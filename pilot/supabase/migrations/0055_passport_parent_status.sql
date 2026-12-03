-- Add a parent-signature state without rewriting old completion/reward records.
begin;
alter table public.pilot_passport_checks add column missing_parent boolean not null default false,add constraint passport_parent_incomplete check(not(completed and missing_parent));
alter table public.pilot_passport_check_history add column missing_parent boolean not null default false,add constraint passport_history_parent_incomplete check(not(completed and missing_parent));
create function pilot_private.normalize_passport_parent() returns trigger language plpgsql set search_path='' as $$
begin if new.completed then new.missing_parent:=false; end if;return new;end;$$;
create trigger passport_parent_before before insert or update on public.pilot_passport_checks for each row execute function pilot_private.normalize_passport_parent();
revoke all on function pilot_private.normalize_passport_parent() from public,anon,authenticated;
create or replace function pilot_private.record_passport_history() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if TG_OP='INSERT' or new.completed is distinct from old.completed or new.missing_parent is distinct from old.missing_parent then
  insert into public.pilot_passport_check_history(class_id,student_id,passport_id,week,completed,missing_parent,happened_at)
  values(new.class_id,new.student_id,new.passport_id,new.week,new.completed,new.missing_parent,pilot_private.overdue_now());
 end if;return new;
end;$$;
create function public.set_pilot_passport_status(target_class uuid,target_passport uuid,target_student uuid,target_week integer,passport_status text) returns void language plpgsql security definer set search_path='' as $$
declare term uuid;max_week integer;
begin
 select term_id into term from public.pilot_passports where id=target_passport and class_id=target_class;
 perform pilot_private.lock_passport_term(target_class,term);
 if passport_status is null or passport_status not in ('not_started','missing_parent','completed') or target_week is null
 or not exists(select 1 from public.pilot_passports where id=target_passport and class_id=target_class and not archived and target_week between first_week and last_week)
 or not exists(select 1 from public.pilot_students where id=target_student and class_id=target_class and deleted_at is null)
 then raise exception 'Passport check access denied' using errcode='42501';end if;
 select ((end_date-start_date+(extract(isodow from start_date)::integer-1))/7)+1 into max_week from public.pilot_terms where id=term and class_id=target_class;
 if passport_status='completed' and target_week>max_week then raise exception 'Week outside term' using errcode='23514';end if;
 insert into public.pilot_passport_checks(class_id,passport_id,student_id,week,completed,missing_parent,completed_at)
 values(target_class,target_passport,target_student,target_week,passport_status='completed',passport_status='missing_parent',case when passport_status='completed' then now() else null end)
 on conflict(passport_id,student_id,week) do update set completed=excluded.completed,missing_parent=excluded.missing_parent,completed_at=case when excluded.completed then coalesce(pilot_passport_checks.completed_at,excluded.completed_at) else null end,updated_at=now()
 where pilot_passport_checks.completed is distinct from excluded.completed or pilot_passport_checks.missing_parent is distinct from excluded.missing_parent;
end;$$;
revoke all on function public.set_pilot_passport_status(uuid,uuid,uuid,integer,text) from public,anon,authenticated;
grant execute on function public.set_pilot_passport_status(uuid,uuid,uuid,integer,text) to authenticated;
do $$
declare source text;patched text;signature text;
begin
 select pg_get_functiondef('public.set_pilot_passport_check(uuid,uuid,uuid,integer,boolean)'::regprocedure) into source;
 patched:=replace(source,'set completed=excluded.completed,','set missing_parent=false,completed=excluded.completed,');
 if source=patched then raise exception 'Binary passport compatibility target missing';end if;execute patched;
 select pg_get_functiondef('public.get_pilot_display_learning(text,uuid)'::regprocedure) into source;
 patched:=replace(source,'''completed'',h.completed)', '''completed'',h.completed,''missing_parent'',h.missing_parent)');
 if source=patched then raise exception 'Passport display target missing';end if;execute patched;
 foreach signature in array array['public.export_pilot_class(uuid)','pilot_private.backup_class_export(uuid)'] loop
 source:=pg_get_functiondef(signature::regprocedure);
 if position($n$''schema_revision'',54$n$ in source)=0 then raise exception 'Unexpected export revision';end if;
 execute replace(source,$n$''schema_revision'',54$n$,$n$''schema_revision'',55$n$);
 end loop;
end;$$;
notify pgrst,'reload schema';
commit;
