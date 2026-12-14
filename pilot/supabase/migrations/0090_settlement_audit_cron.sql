-- CLOUD ONLY: independent pilot project. UTC 16:20 = Taiwan 00:20.
begin;
create extension if not exists pg_cron with schema pg_catalog;
do $$begin
 if to_regprocedure('pilot_private.run_settlement_audit()') is null then raise exception 'Audit engine missing';end if;
 if coalesce(current_setting('cron.timezone',true),'GMT') not in ('GMT','UTC','Etc/UTC') then raise exception 'Expected UTC cron timezone';end if;
 if exists(select 1 from cron.job where jobname='teacher-pilot-settlement-audit-v1' and (command<>'select pilot_private.run_settlement_audit();' or schedule<>'20 16 * * *' or username<>current_user)) then raise exception 'Existing audit cron differs';end if;
end $$;
select cron.schedule('teacher-pilot-settlement-audit-v1','20 16 * * *','select pilot_private.run_settlement_audit();');
commit;
