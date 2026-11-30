-- Local-tested capability only. No cron job or cloud activation is included.
begin;
create function pilot_private.homework_overdue_now() returns timestamptz language sql stable set search_path='' as $$select now()$$;
alter table public.pilot_assignments add column created_at timestamptz not null default pilot_private.homework_overdue_now();
alter table public.pilot_students add column homework_eligible_since timestamptz not null default pilot_private.homework_overdue_now();
alter table public.pilot_assignments add column homework_eligible_since timestamptz not null default pilot_private.homework_overdue_now();
alter table public.pilot_workbooks add column homework_eligible_since timestamptz not null default pilot_private.homework_overdue_now();
create function pilot_private.refresh_student_homework_eligibility() returns trigger language plpgsql security definer set search_path='' as $$
begin if old.deleted_at is not null and new.deleted_at is null then new.homework_eligible_since:=pilot_private.homework_overdue_now();end if;return new;end;$$;
create function pilot_private.refresh_homework_eligibility() returns trigger language plpgsql security definer set search_path='' as $$
begin if old.archived and not new.archived then new.homework_eligible_since:=pilot_private.homework_overdue_now();end if;return new;end;$$;
create trigger pilot_student_homework_eligibility before update on public.pilot_students for each row execute function pilot_private.refresh_student_homework_eligibility();
create trigger pilot_assignment_homework_eligibility before update on public.pilot_assignments for each row execute function pilot_private.refresh_homework_eligibility();
create trigger pilot_workbook_homework_eligibility before update on public.pilot_workbooks for each row execute function pilot_private.refresh_homework_eligibility();
create table public.pilot_homework_check_history(
 id bigint generated always as identity primary key,class_id uuid not null,student_id uuid not null,assignment_id uuid not null,
 status text not null check(status in ('missing','pending','correction','completed')),happened_at timestamptz not null default pilot_private.homework_overdue_now(),
 foreign key(class_id,student_id) references public.pilot_students(class_id,id),foreign key(class_id,assignment_id) references public.pilot_assignments(class_id,id)
);
create index pilot_homework_history_lookup on public.pilot_homework_check_history(class_id,student_id,assignment_id,happened_at desc,id desc);
insert into public.pilot_homework_check_history(class_id,student_id,assignment_id,status) select class_id,student_id,assignment_id,status from public.pilot_homework_checks;
create function pilot_private.record_homework_history() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if TG_OP='INSERT' or new.status is distinct from old.status then
  insert into public.pilot_homework_check_history(class_id,student_id,assignment_id,status) values(new.class_id,new.student_id,new.assignment_id,new.status);
 end if;
 return new;
end;$$;
create trigger pilot_homework_history_after after insert or update on public.pilot_homework_checks for each row execute function pilot_private.record_homework_history();
create table public.pilot_homework_overdue_settings(
 class_id uuid primary key references public.pilot_classes(id),enabled boolean not null,enabled_on date,
 actor_id uuid not null references public.pilot_teachers(id),updated_at timestamptz not null default now(),check(not enabled or enabled_on is not null)
);
create table public.pilot_homework_overdue_runs(
 class_id uuid not null references public.pilot_classes(id),day date not null,status text not null check(status in ('success','failed')),
 entry_count integer not null default 0 check(entry_count>=0),attempts integer not null default 1 check(attempts>0),error_code text,finished_at timestamptz not null default now(),primary key(class_id,day)
);
create table public.pilot_homework_overdue_entries(
 class_id uuid not null,student_id uuid not null,assignment_id uuid not null,due_day date not null,ledger_id uuid not null unique,rule_version integer not null,
 primary key(class_id,student_id,assignment_id),foreign key(class_id,student_id,ledger_id) references public.pilot_reward_ledger(class_id,student_id,id),
 foreign key(class_id,assignment_id) references public.pilot_assignments(class_id,id),foreign key(class_id,rule_version) references public.pilot_reward_rule_history(class_id,version)
);
alter table public.pilot_homework_check_history enable row level security;
alter table public.pilot_homework_overdue_settings enable row level security;
alter table public.pilot_homework_overdue_runs enable row level security;
alter table public.pilot_homework_overdue_entries enable row level security;
revoke all on public.pilot_homework_check_history,public.pilot_homework_overdue_settings,public.pilot_homework_overdue_runs,public.pilot_homework_overdue_entries from public,anon,authenticated;
grant select on public.pilot_homework_overdue_settings,public.pilot_homework_overdue_runs,public.pilot_homework_overdue_entries to authenticated;
create policy homework_overdue_setting_owner on public.pilot_homework_overdue_settings for select to authenticated using(exists(select 1 from public.pilot_classes c where c.id=class_id and 'rewards'=any(c.enabled_modules)));
create policy homework_overdue_run_owner on public.pilot_homework_overdue_runs for select to authenticated using(exists(select 1 from public.pilot_classes c where c.id=class_id and 'rewards'=any(c.enabled_modules)));
create policy homework_overdue_entry_owner on public.pilot_homework_overdue_entries for select to authenticated using(exists(select 1 from public.pilot_classes c where c.id=class_id and 'rewards'=any(c.enabled_modules)));
create function public.configure_pilot_homework_overdue(target_class uuid,is_enabled boolean) returns void language plpgsql security definer set search_path='' as $$
declare teacher uuid:=pilot_private.require_teacher();
begin
 perform 1 from public.pilot_classes where id=target_class and owner_id=teacher and deleted_at is null and 'rewards'=any(enabled_modules) and (is_enabled is not true or 'homework'=any(enabled_modules)) for update;
 if not found then raise exception 'Homework overdue access denied' using errcode='42501'; end if;
 if is_enabled is null or (is_enabled and not exists(select 1 from public.pilot_reward_rules where class_id=target_class)) then raise exception 'Confirmed rules required' using errcode='23514'; end if;
 insert into public.pilot_homework_overdue_settings(class_id,enabled,enabled_on,actor_id,updated_at) values(target_class,is_enabled,case when is_enabled then timezone('Asia/Taipei',pilot_private.homework_overdue_now())::date end,teacher,pilot_private.homework_overdue_now())
 on conflict(class_id) do update set enabled=excluded.enabled,enabled_on=case when excluded.enabled and not pilot_homework_overdue_settings.enabled then excluded.enabled_on else pilot_homework_overdue_settings.enabled_on end,actor_id=teacher,updated_at=excluded.updated_at;
end;$$;
create function pilot_private.settle_homework_overdue_class(target_class uuid) returns integer language plpgsql security definer set search_path='' as $$
declare classroom public.pilot_classes%rowtype; settings public.pilot_homework_overdue_settings%rowtype; term public.pilot_terms%rowtype; rules public.pilot_reward_rules%rowtype;
 penalty_day date:=timezone('Asia/Taipei',pilot_private.homework_overdue_now())::date-1;cutoff timestamptz;amount integer;source record;entry_id uuid;entries integer:=0;
begin
 select * into classroom from public.pilot_classes where id=target_class and deleted_at is null and 'rewards'=any(enabled_modules) and 'homework'=any(enabled_modules) for update;
 if not found or not exists(select 1 from public.pilot_teachers where id=classroom.owner_id and active) then return 0; end if;
 select * into settings from public.pilot_homework_overdue_settings where class_id=target_class and enabled;
 if not found or penalty_day<settings.enabled_on then return 0; end if;
 if exists(select 1 from public.pilot_homework_overdue_runs where class_id=target_class and day=penalty_day and status='success') then return 0; end if;
 select * into term from public.pilot_terms where class_id=target_class and active;
 if found and pilot_private.is_school_day(term.id,penalty_day) then
  select * into rules from public.pilot_reward_rules where class_id=target_class;
  if not found then raise exception 'Confirmed rules missing' using errcode='23514'; end if;
  amount:=(rules.rules->>'homework_missed_coins')::integer;cutoff:=(penalty_day+1)::timestamp at time zone 'Asia/Taipei';
  if amount<0 then
   for source in
    select s.id student_id,a.id assignment_id,a.content from public.pilot_students s
    join public.pilot_assignments a on a.class_id=s.class_id and a.term_id=term.id and a.due_day=penalty_day and not a.archived and a.created_at<cutoff and a.homework_eligible_since<cutoff
    join public.pilot_workbooks b on b.class_id=a.class_id and b.id=a.workbook_id and not b.archived and b.homework_eligible_since<cutoff
    where s.class_id=target_class and s.deleted_at is null and s.created_at<cutoff and s.homework_eligible_since<cutoff
     and not exists(select 1 from public.pilot_attendance t where t.class_id=target_class and t.student_id=s.id and t.day=penalty_day and t.absent)
     and coalesce((select h.status from public.pilot_homework_check_history h where h.class_id=target_class and h.student_id=s.id and h.assignment_id=a.id and h.happened_at<cutoff order by h.happened_at desc,h.id desc limit 1),'missing')='missing'
     and not exists(select 1 from public.pilot_homework_overdue_entries e where e.class_id=target_class and e.student_id=s.id and e.assignment_id=a.id)
    order by s.id,a.id
   loop
    insert into public.pilot_reward_ledger(class_id,student_id,request_id,coin_delta,xp_delta,reason,actor_id) values(target_class,source.student_id,gen_random_uuid(),amount,0,'作業未交 '||penalty_day::text||' '||left(source.content,150),settings.actor_id) returning id into entry_id;
    insert into public.pilot_reward_balances(class_id,student_id,coin_net,xp_total) values(target_class,source.student_id,0,0) on conflict(class_id,student_id) do nothing;
    update public.pilot_reward_balances set coin_net=coin_net+amount where class_id=target_class and student_id=source.student_id;
    insert into public.pilot_homework_overdue_entries(class_id,student_id,assignment_id,due_day,ledger_id,rule_version) values(target_class,source.student_id,source.assignment_id,penalty_day,entry_id,rules.version);entries:=entries+1;
   end loop;
  end if;
 end if;
 insert into public.pilot_homework_overdue_runs(class_id,day,status,entry_count,finished_at) values(target_class,penalty_day,'success',entries,pilot_private.homework_overdue_now())
 on conflict(class_id,day) do update set status='success',entry_count=excluded.entry_count,attempts=pilot_homework_overdue_runs.attempts+1,error_code=null,finished_at=excluded.finished_at;
 return entries;
end;$$;
create function pilot_private.run_homework_overdue() returns integer language plpgsql security definer set search_path='' as $$
declare target record;processed integer:=0;
begin
 for target in select s.class_id from public.pilot_homework_overdue_settings s join public.pilot_classes c on c.id=s.class_id join public.pilot_teachers t on t.id=c.owner_id and t.active
 where s.enabled and c.deleted_at is null and 'rewards'=any(c.enabled_modules) and 'homework'=any(c.enabled_modules) and s.enabled_on<=timezone('Asia/Taipei',pilot_private.homework_overdue_now())::date-1
 and not exists(select 1 from public.pilot_homework_overdue_runs r where r.class_id=s.class_id and r.day=timezone('Asia/Taipei',pilot_private.homework_overdue_now())::date-1 and r.status='success') order by s.class_id
 loop
  begin perform pilot_private.settle_homework_overdue_class(target.class_id);processed:=processed+1;
  exception when others then
   insert into public.pilot_homework_overdue_runs(class_id,day,status,error_code,finished_at) values(target.class_id,timezone('Asia/Taipei',pilot_private.homework_overdue_now())::date-1,'failed',SQLSTATE,pilot_private.homework_overdue_now())
   on conflict(class_id,day) do update set status='failed',attempts=pilot_homework_overdue_runs.attempts+1,error_code=excluded.error_code,finished_at=excluded.finished_at;
  end;
 end loop;
 return processed;
end;$$;
revoke all on function pilot_private.homework_overdue_now(),pilot_private.refresh_student_homework_eligibility(),pilot_private.refresh_homework_eligibility(),pilot_private.record_homework_history(),pilot_private.settle_homework_overdue_class(uuid),pilot_private.run_homework_overdue(),public.configure_pilot_homework_overdue(uuid,boolean) from public,anon,authenticated;
grant execute on function public.configure_pilot_homework_overdue(uuid,boolean) to authenticated;
-- Updated export and class-pause definitions follow; no scheduler is installed.
create or replace function public.configure_pilot_modules(target_class uuid,selected_modules text[]) returns void language plpgsql security definer set search_path='' as $$
declare teacher uuid:=pilot_private.require_teacher();
begin
 if selected_modules is null then raise exception 'Modules required' using errcode='23514'; end if;
 update public.pilot_classes set enabled_modules=selected_modules,modules_configured_at=now() where id=target_class and owner_id=teacher and deleted_at is null;
 if not found then raise exception 'Class access denied' using errcode='42501'; end if;
 if not(selected_modules @> array['homework','rewards']::text[]) then
  update public.pilot_homework_overdue_settings set enabled=false,actor_id=teacher,updated_at=pilot_private.homework_overdue_now() where class_id=target_class and enabled;
 end if;
end;$$;
create or replace function public.export_pilot_class(target_class uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare teacher uuid:=pilot_private.require_teacher();table_name text;parts text[]:=array[]::text[];snapshot jsonb;payload text;digest text;counts jsonb;export_id uuid:=gen_random_uuid();byte_count integer;
 -- Explicit allowlist. Adding a table requires reviewing its fields and restore implications.
 tables text[]:=array[
 'pilot_students','pilot_terms','pilot_day_overrides','pilot_calendar_events','pilot_workbooks','pilot_contact_days','pilot_assignments','pilot_homework_checks',
 'pilot_attendance','pilot_routine_checks','pilot_passports','pilot_passport_checks','pilot_reading_checks','pilot_return_days','pilot_return_checks',
 'pilot_reward_balances','pilot_reward_ledger','pilot_reward_rules','pilot_reward_rule_history','pilot_routine_reward_settings','pilot_routine_reward_effects','pilot_routine_reward_entries',
 'pilot_reading_reward_settings','pilot_reading_reward_effects','pilot_reading_reward_entries','pilot_passport_reward_settings','pilot_passport_reward_effects','pilot_passport_reward_entries',
 'pilot_homework_reward_settings','pilot_homework_reward_effects','pilot_homework_reward_entries','pilot_passport_check_history','pilot_passport_overdue_settings','pilot_passport_overdue_runs','pilot_passport_overdue_entries',
 'pilot_shop_items','pilot_student_rewards','pilot_reward_history','pilot_shop_settings','pilot_shop_setting_history','pilot_purchase_receipts',
 'pilot_display_submissions','pilot_display_routine_receipts','pilot_display_learning_receipts','pilot_debt_preferences','pilot_display_settings','pilot_duty_plans','pilot_duty_assignments',
 'pilot_duty_covers','pilot_duty_cover_jobs','pilot_duty_cover_events','pilot_lunch_media','pilot_lunch_media_events','pilot_homework_check_history','pilot_homework_overdue_settings','pilot_homework_overdue_runs','pilot_homework_overdue_entries'];
begin
 perform 1 from public.pilot_classes where id=target_class and owner_id=teacher and deleted_at is null for update;
 if not found then raise exception 'Class export access denied' using errcode='42501'; end if;
 if exists(select 1 from public.pilot_class_exports where class_id=target_class and created_at>now()-interval '30 seconds') then raise exception 'Wait 30 seconds before another export' using errcode='23514'; end if;
 foreach table_name in array tables loop
  parts:=array_append(parts,format('select %L as name,coalesce((select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) from public.%I t where %s),''[]''::jsonb) as data',table_name,table_name,case when table_name='pilot_day_overrides' then 't.term_id in (select id from public.pilot_terms where class_id=$1)' else 't.class_id=$1' end));
 end loop;
 -- All business rows are read by one SQL statement, hence one MVCC snapshot.
 execute 'select jsonb_build_object(''format'',''teacher-pilot-class-export/1'',''schema_revision'',44,''export_id'',$2,''generated_at'',now(),''class'',(select to_jsonb(c)-''owner_id'' from public.pilot_classes c where c.id=$1),''tables'',(select jsonb_object_agg(name,data) from ('||array_to_string(parts,' union all ')||') rows),''excluded'',jsonb_build_array(''teacher identities'',''auth and session data'',''display device credentials'',''private worker configuration'',''export metadata''))' into snapshot using target_class,export_id;
 payload:=snapshot::text;byte_count:=octet_length(payload);
 if byte_count>3145728 then raise exception 'Class export exceeds 3 MB; no truncated export created' using errcode='23514'; end if;
 select jsonb_object_agg(key,jsonb_array_length(value)) into counts from jsonb_each(snapshot->'tables');
 if (select sum(value::integer) from jsonb_each_text(counts))>50000 then raise exception 'Class export row limit exceeded' using errcode='23514'; end if;
 digest:=encode(sha256(convert_to(payload,'UTF8')),'hex');
 insert into public.pilot_class_exports(id,class_id,actor_id,sha256,bytes,counts) values(export_id,target_class,teacher,digest,byte_count,counts);
 return jsonb_build_object('id',export_id,'payload',payload,'sha256',digest,'bytes',byte_count,'counts',counts);
end;$$;

create or replace function public.change_pilot_class_state(target_class uuid,class_action text,expected_paused_at timestamptz,request_key uuid,action_note text) returns void
language plpgsql security definer set search_path='' as $$
declare teacher uuid:=pilot_private.require_teacher(); classroom public.pilot_classes%rowtype; prior pilot_private.class_lifecycle_events%rowtype; setting_table text; shop public.pilot_shop_settings%rowtype;
begin
 if class_action is null or class_action not in ('pause','resume') or request_key is null or action_note is null or char_length(btrim(action_note)) not between 1 and 200 then raise exception 'Invalid class state request' using errcode='23514'; end if;
 -- Same teacher lock as class creation: recovery cannot race a new active class.
 perform pg_advisory_xact_lock(hashtextextended(teacher::text,0));
 select * into classroom from public.pilot_classes where id=target_class and owner_id=teacher for update;
 if not found then raise exception 'Class state access denied' using errcode='42501'; end if;
 select * into prior from pilot_private.class_lifecycle_events where actor_id=teacher and request_id=request_key;
 if found then
  if prior.class_id<>target_class or prior.action<>class_action or prior.expected_paused_at is distinct from expected_paused_at or prior.note<>btrim(action_note) then raise exception 'Class state request conflict' using errcode='23514'; end if;
  return;
 end if;
 if classroom.deleted_at is distinct from expected_paused_at then raise exception 'Class state changed; reload' using errcode='40001'; end if;
 if class_action='pause' then
  if classroom.deleted_at is not null then raise exception 'Class already paused' using errcode='23514'; end if;
  -- Revoke rather than just hide: old whiteboard tokens never recover on resume.
  update public.pilot_display_devices set revoked_at=coalesce(revoked_at,now()),code_hash=null where class_id=target_class and revoked_at is null;
  foreach setting_table in array array['pilot_routine_reward_settings','pilot_reading_reward_settings','pilot_passport_reward_settings','pilot_homework_reward_settings','pilot_passport_overdue_settings','pilot_homework_overdue_settings'] loop
   execute format('update public.%I set enabled=false,actor_id=$2,updated_at=now() where class_id=$1 and enabled',setting_table) using target_class,teacher;
  end loop;
  select * into shop from public.pilot_shop_settings where class_id=target_class;
  if found and shop.is_open then
   insert into public.pilot_shop_setting_history(class_id,version,is_open,actor_id) values(target_class,shop.version+1,false,teacher);
   update public.pilot_shop_settings set is_open=false,version=shop.version+1,actor_id=teacher,updated_at=now() where class_id=target_class;
  end if;
  update public.pilot_classes set deleted_at=now() where id=target_class;
 else
  if classroom.deleted_at is null then raise exception 'Class is not paused' using errcode='23514'; end if;
  if exists(select 1 from public.pilot_classes where owner_id=teacher and deleted_at is null and id<>target_class) then raise exception 'Another class is active' using errcode='23514'; end if;
  update public.pilot_classes set deleted_at=null where id=target_class;
 end if;
 insert into pilot_private.class_lifecycle_events(class_id,actor_id,request_id,action,expected_paused_at,note) values(target_class,teacher,request_key,class_action,expected_paused_at,btrim(action_note));
end;$$;

commit;
