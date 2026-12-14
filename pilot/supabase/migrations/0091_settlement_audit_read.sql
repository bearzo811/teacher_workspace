-- Owner-only bounded read; no ability to run audit, change balances or see other classes.
begin;
create function public.list_pilot_settlement_audits(target_class uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare teacher uuid:=pilot_private.require_teacher();result jsonb;
begin
 if not exists(select 1 from public.pilot_classes where id=target_class and owner_id=teacher and deleted_at is null) then raise exception 'Audit read denied' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(r) order by day desc),'[]'::jsonb) into result from (
 select day,status,checked_at,attempts,report from pilot_private.settlement_audits where class_id=target_class order by day desc limit 14
 ) r;
 return result;
end $$;
revoke all on function public.list_pilot_settlement_audits(uuid) from public,anon,authenticated;
grant execute on function public.list_pilot_settlement_audits(uuid) to authenticated;
commit;
