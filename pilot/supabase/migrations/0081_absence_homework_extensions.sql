-- Attendance creates audited individual extensions; it never marks homework complete or replays money.
begin;
alter table public.pilot_homework_exceptions add column origin text not null default 'manual' check(origin in ('manual','absence'));
alter table public.pilot_homework_exception_history add column origin text not null default 'manual' check(origin in ('manual','absence'));
alter table public.pilot_learning_policy add column absence_auto_extension boolean not null default true,add column absence_extension_from date not null default pilot_private.reward_today();
insert into public.pilot_learning_policy(class_id,version) select id,1 from public.pilot_classes where deleted_at is null on conflict(class_id) do nothing;
create function pilot_private.initialize_absence_policy() returns trigger language plpgsql security definer set search_path='' as $$begin insert into public.pilot_learning_policy(class_id,version) values(new.id,1) on conflict do nothing;return new;end $$;
revoke all on function pilot_private.initialize_absence_policy() from public,anon,authenticated;
create trigger initialize_absence_policy after insert on public.pilot_classes for each row execute function pilot_private.initialize_absence_policy();
-- Explicit teacher arrangements take priority, including an explicit return to the whole-class date.
do $$declare s text;begin
 s:=pg_get_functiondef('public.set_pilot_homework_exception(uuid,uuid,uuid,text,date,text,integer)'::regprocedure);
 s:=replace(s,$q$if found and prior.kind=arrangement$q$, $q$if found and prior.origin='manual' and prior.kind=arrangement$q$);
 s:=replace(s,'actor_id=excluded.actor_id,updated_at=now()', $q$actor_id=excluded.actor_id,origin='manual',updated_at=now()$q$);execute s;
end $$;
create function pilot_private.reconcile_absence_homework(room uuid,person uuid,only_assignment uuid default null) returns void language plpgsql security definer set search_path='' as $$
declare policy public.pilot_learning_policy%rowtype;owner uuid;a record;prior public.pilot_homework_exceptions%rowtype;candidate date;next_kind text;next_note text;next_version integer;
begin
 select c.owner_id into owner from public.pilot_classes c where c.id=room and c.deleted_at is null and 'homework'=any(c.enabled_modules);
 if not found or not exists(select 1 from public.pilot_students where id=person and class_id=room and deleted_at is null) then return;end if;
 select * into policy from public.pilot_learning_policy where class_id=room;if policy.absence_auto_extension is distinct from true then return;end if;
 for a in select x.id,x.term_id,x.due_day,t.end_date from public.pilot_assignments x join public.pilot_terms t on t.id=x.term_id and t.class_id=x.class_id and t.active join public.pilot_workbooks b on b.id=x.workbook_id and b.class_id=x.class_id and not b.archived
 where x.class_id=room and not x.archived and x.due_day>=policy.absence_extension_from and (only_assignment is null or x.id=only_assignment)
 and not exists(select 1 from public.pilot_homework_checks h where h.assignment_id=x.id and h.student_id=person and h.status<>'missing') loop
 select * into prior from public.pilot_homework_exceptions where assignment_id=a.id and student_id=person for update;
 if found and prior.origin='manual' then continue;end if;
 candidate:=a.due_day;next_note:='';next_kind:='normal';
 if exists(select 1 from public.pilot_attendance where class_id=room and student_id=person and day=a.due_day and absent) then
 candidate:=a.due_day+1;
 while candidate<=a.end_date and (not pilot_private.is_school_day(a.term_id,candidate) or exists(select 1 from public.pilot_attendance where class_id=room and student_id=person and day=candidate and absent)) loop candidate:=candidate+1;end loop;
 if candidate>a.end_date then candidate:=null;next_note:='學期內沒有下一個上課日，請老師安排。';else next_kind:='extended';end if;
 else candidate:=null;end if;
 if prior.assignment_id is null and next_kind='normal' and next_note='' then continue;end if;
 if prior.kind=next_kind and prior.due_day is not distinct from candidate and prior.note=next_note then continue;end if;
 next_version:=coalesce(prior.version,0)+1;
 insert into public.pilot_homework_exceptions(class_id,assignment_id,student_id,kind,due_day,note,version,actor_id,origin)
 values(room,a.id,person,next_kind,candidate,next_note,next_version,owner,'absence')
 on conflict(assignment_id,student_id) do update set kind=excluded.kind,due_day=excluded.due_day,note=excluded.note,version=excluded.version,actor_id=excluded.actor_id,origin='absence',updated_at=now();
 insert into public.pilot_homework_exception_history select * from public.pilot_homework_exceptions where assignment_id=a.id and student_id=person;
 end loop;
end $$;
revoke all on function pilot_private.reconcile_absence_homework(uuid,uuid,uuid) from public,anon,authenticated;
create function pilot_private.sync_absence_homework() returns trigger language plpgsql security definer set search_path='' as $$
declare room uuid;person uuid;assignment uuid;begin
 if TG_TABLE_NAME='pilot_attendance' then perform pilot_private.reconcile_absence_homework(new.class_id,new.student_id);return new;
 elsif TG_TABLE_NAME='pilot_homework_checks' then if new.status='missing' then perform pilot_private.reconcile_absence_homework(new.class_id,new.student_id,new.assignment_id);end if;return new;
 elsif TG_TABLE_NAME='pilot_assignments' then room:=new.class_id;assignment:=new.id;
 elsif TG_TABLE_NAME='pilot_learning_policy' then room:=new.class_id;
 else select class_id into room from public.pilot_terms where id=coalesce(new.term_id,old.term_id);end if;
 for person in select id from public.pilot_students where class_id=room and deleted_at is null loop perform pilot_private.reconcile_absence_homework(room,person,assignment);end loop;return coalesce(new,old);
end $$;
revoke all on function pilot_private.sync_absence_homework() from public,anon,authenticated;
create trigger sync_absence_homework after insert or update on public.pilot_attendance for each row execute function pilot_private.sync_absence_homework();
create trigger sync_assignment_absence after insert or update of due_day,archived on public.pilot_assignments for each row execute function pilot_private.sync_absence_homework();
create trigger sync_returned_homework_absence after insert or update on public.pilot_homework_checks for each row execute function pilot_private.sync_absence_homework();
create trigger sync_policy_absence after update of absence_auto_extension on public.pilot_learning_policy for each row when(new.absence_auto_extension and not old.absence_auto_extension) execute function pilot_private.sync_absence_homework();
create trigger sync_calendar_absence after insert or update or delete on public.pilot_day_overrides for each row execute function pilot_private.sync_absence_homework();
create function public.save_pilot_learning_policy(room uuid,break_required boolean,shop_required boolean,auto_extension boolean,expected_version integer) returns integer language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.require_teacher();prior public.pilot_learning_policy%rowtype;v integer;begin
 perform 1 from public.pilot_classes where id=room and owner_id=who and deleted_at is null for update;if not found then raise exception 'Class access denied' using errcode='42501';end if;
 if break_required is null or shop_required is null or auto_extension is null or expected_version is null or expected_version<0 then raise exception 'Invalid policy' using errcode='23514';end if;
 select * into prior from public.pilot_learning_policy where class_id=room for update;
 if (prior.enforce_break,prior.enforce_shop,prior.absence_auto_extension) is not distinct from (break_required,shop_required,auto_extension) then return prior.version;end if;
 if coalesce(prior.version,0)<>expected_version then raise exception 'Policy changed' using errcode='PT409';end if;v:=coalesce(prior.version,0)+1;
 insert into public.pilot_learning_policy(class_id,enforce_break,enforce_shop,absence_auto_extension,version) values(room,break_required,shop_required,auto_extension,v)
 on conflict(class_id) do update set enforce_break=excluded.enforce_break,enforce_shop=excluded.enforce_shop,absence_auto_extension=excluded.absence_auto_extension,version=excluded.version,updated_at=now();return v;
end $$;
revoke all on function public.save_pilot_learning_policy(uuid,boolean,boolean,boolean,integer) from public,anon,authenticated;grant execute on function public.save_pilot_learning_policy(uuid,boolean,boolean,boolean,integer) to authenticated;
-- Apply only from this release day forward. Historical penalties/rewards and manual arrangements stay untouched.
do $$declare r record;before_count bigint:=(select count(*) from public.pilot_reward_ledger);begin
 for r in select distinct class_id,student_id from public.pilot_attendance where absent and day>=pilot_private.reward_today() loop perform pilot_private.reconcile_absence_homework(r.class_id,r.student_id);end loop;
 if before_count<>(select count(*) from public.pilot_reward_ledger) then raise exception 'Absence extension must not change ledger';end if;
end $$;
do $$declare fn text;s text;begin foreach fn in array array['public.export_pilot_class(uuid)','pilot_private.backup_class_export(uuid)'] loop s:=pg_get_functiondef(fn::regprocedure);s:=regexp_replace(s,$n$''schema_revision'',\s*[0-9]+$n$,$n$''schema_revision'',81$n$);execute s;end loop;end $$;
commit;
