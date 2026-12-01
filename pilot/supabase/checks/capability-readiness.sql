-- Read-only catalog checks. No student/business rows, secrets, changes or jobs.
-- Execute only in the independent pilot project yqogdgvkeghyuibydqhw.
with homework_tables as (
 select c.relname,c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and c.relname in ('pilot_homework_check_history','pilot_homework_overdue_settings','pilot_homework_overdue_runs','pilot_homework_overdue_entries')
), capabilities as (
 select 'homework_overdue'::text capability,jsonb_build_object(
 'all_four_tables', (select count(*)=4 from homework_tables),
 'all_tables_rls', (select count(*)=4 and bool_and(relrowsecurity) from homework_tables),
 'tracking_columns', (select count(*)=4 from information_schema.columns where table_schema='public' and
  ((table_name='pilot_assignments' and column_name in ('created_at','homework_eligible_since')) or (table_name in ('pilot_students','pilot_workbooks') and column_name='homework_eligible_since'))),
 'worker_installed',to_regprocedure('pilot_private.run_homework_overdue()') is not null,
 'worker_not_public',not coalesce(has_function_privilege('anon',to_regprocedure('pilot_private.run_homework_overdue()'),'execute'),false)
  and not coalesce(has_function_privilege('authenticated',to_regprocedure('pilot_private.run_homework_overdue()'),'execute'),false),
 'teacher_configure',coalesce(has_function_privilege('authenticated',to_regprocedure('public.configure_pilot_homework_overdue(uuid,boolean)'),'execute'),false),
 'anonymous_configure_denied',not coalesce(has_function_privilege('anon',to_regprocedure('public.configure_pilot_homework_overdue(uuid,boolean)'),'execute'),false)
 ) checks
 union all
 select 'term_switch_guard',jsonb_build_object(
 'private_version_table',to_regclass('pilot_private.term_switch_versions') is not null,
 'version_table_rls',coalesce((select c.relrowsecurity from pg_class c where c.oid=to_regclass('pilot_private.term_switch_versions')),false),
 'rotation_trigger',exists(select 1 from pg_trigger where tgrelid=to_regclass('public.pilot_terms') and tgname='pilot_term_switch_version' and not tgisinternal and tgenabled='O'),
 'teacher_context',coalesce(has_function_privilege('authenticated',to_regprocedure('public.get_pilot_term_switch_context(uuid)'),'execute'),false),
 'teacher_checked_switch',coalesce(has_function_privilege('authenticated',to_regprocedure('public.activate_pilot_term_checked(uuid,uuid)'),'execute'),false),
 'nonretrying_conflict',coalesce((select p.prosrc like '%errcode=''PT409''%' and p.prosrc not like '%errcode=''40001''%' from pg_proc p where p.oid=to_regprocedure('public.activate_pilot_term_checked(uuid,uuid)')),false),
 'unchecked_switch_denied',not coalesce(has_function_privilege('authenticated',to_regprocedure('public.activate_pilot_term(uuid)'),'execute'),false),
 'anonymous_context_denied',not coalesce(has_function_privilege('anon',to_regprocedure('public.get_pilot_term_switch_context(uuid)'),'execute'),false),
 'anonymous_switch_denied',not coalesce(has_function_privilege('anon',to_regprocedure('public.activate_pilot_term_checked(uuid,uuid)'),'execute'),false)
 )
)
select capability,not exists(select 1 from jsonb_each(checks) e where e.value<>'true'::jsonb) database_ready,checks
from capabilities order by capability;
-- database_ready validates this catalog contract, not natural cron execution,
-- application flags, rule choices, concurrency, data preservation or UI behavior.
