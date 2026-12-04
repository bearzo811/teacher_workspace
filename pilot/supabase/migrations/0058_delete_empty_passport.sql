begin;
-- Only unused plans can be removed. Retained false checks also count as history.
create function public.delete_empty_pilot_passport(target_class uuid,target_passport uuid) returns void
language plpgsql security definer set search_path='' as $$
declare term uuid;
begin
 select term_id into term from public.pilot_passports where id=target_passport and class_id=target_class;
 perform pilot_private.lock_passport_term(target_class,term);
 if not exists(select 1 from public.pilot_passports where id=target_passport and class_id=target_class) then
  raise exception 'Passport unavailable' using errcode='42501';
 end if;
 if exists(select 1 from public.pilot_passport_checks where class_id=target_class and passport_id=target_passport) then
  raise exception 'Passport has check history; archive instead' using errcode='23514';
 end if;
 delete from public.pilot_passports where id=target_passport and class_id=target_class;
end;
$$;
revoke all on function public.delete_empty_pilot_passport(uuid,uuid) from public,anon,authenticated;
grant execute on function public.delete_empty_pilot_passport(uuid,uuid) to authenticated;
commit;
