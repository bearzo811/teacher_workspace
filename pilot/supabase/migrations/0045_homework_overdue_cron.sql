-- CLOUD ONLY: requires separate approval; do not run in local PGlite or legacy project.
-- Independent pilot yqogdgvkeghyuibydqhw only. UTC 16:10 = Asia/Taipei 00:10.
begin;
create extension if not exists pg_cron with schema pg_catalog;
do $$begin
 if to_regprocedure('pilot_private.run_homework_overdue()') is null then raise exception 'Homework overdue engine is not installed'; end if;
 if coalesce(current_setting('cron.timezone',true),'GMT') not in ('GMT','UTC','Etc/UTC') then raise exception 'Expected UTC cron timezone; no job created'; end if;
 if exists(select 1 from cron.job where jobname='teacher-pilot-homework-overdue-v1' and
  (command<>'select pilot_private.run_homework_overdue();' or schedule<>'10 16 * * *' or username<>current_user)) then raise exception 'Existing homework cron differs; refusing to overwrite'; end if;
end;$$;
select cron.schedule('teacher-pilot-homework-overdue-v1','10 16 * * *','select pilot_private.run_homework_overdue();');
commit;
