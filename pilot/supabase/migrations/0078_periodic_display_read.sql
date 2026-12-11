-- Paired whiteboard read-only periodic checks; requires separate approval.
begin;
-- Only paired-class learning status is public; teacher notes and settings stay private.
alter function public.get_pilot_display_learning(text,uuid) rename to display_learning_before_77;
revoke all on function public.display_learning_before_77(text,uuid) from public,anon,authenticated;
create function public.get_pilot_display_learning(device_token text,selected_student uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare room uuid:=pilot_private.require_display(device_token);data jsonb;begin
 data:=public.display_learning_before_77(device_token,selected_student);
 if not exists(select 1 from public.pilot_classes where id=room and 'periodic_checks'=any(enabled_modules)) then return data;end if;
 return data||jsonb_build_object('students',coalesce((select jsonb_agg(jsonb_build_object('id',id,'seat',seat,'name',name) order by seat) from public.pilot_students where class_id=room and deleted_at is null),'[]'::jsonb),'custom_plans',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'name',t.name) order by t.name,t.id) from public.pilot_custom_tasks t join public.pilot_terms p on p.class_id=t.class_id and p.id=t.term_id and p.active where t.class_id=room and t.kind='check' and not t.archived),'[]'::jsonb));
end $$;
revoke all on function public.get_pilot_display_learning(text,uuid) from public,anon,authenticated;grant execute on function public.get_pilot_display_learning(text,uuid) to anon,authenticated;
create function public.get_pilot_display_periodic_task(device_token text,task uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare room uuid:=pilot_private.require_display(device_token);t public.pilot_custom_tasks%rowtype;term public.pilot_terms%rowtype;periods jsonb;begin
 select * into t from public.pilot_custom_tasks where id=task and class_id=room and kind='check' and not archived;
 if not found or not exists(select 1 from public.pilot_classes where id=room and 'periodic_checks'=any(enabled_modules)) then raise exception 'Periodic task access denied' using errcode='42501';end if;
 select * into term from public.pilot_terms where id=t.term_id and class_id=room and active;if not found then raise exception 'Current term required' using errcode='42501';end if;
 select jsonb_agg(period order by period) into periods from (select distinct pilot_private.custom_period(t,d::date) period from generate_series(term.start_date::timestamp,term.end_date::timestamp,interval '1 day')d)x;
 return jsonb_build_object('id',t.id,'cadence',t.cadence,'periods',periods,'students',to_jsonb(t.students),'checks',coalesce((select jsonb_agg(jsonb_build_object('student_id',c.student_id,'period',c.period,'completed',c.status='done')) from public.pilot_custom_checks c join public.pilot_students s on s.id=c.student_id and s.class_id=c.class_id and s.deleted_at is null where c.task_id=t.id and c.class_id=room),'[]'::jsonb));
end $$;
revoke all on function public.get_pilot_display_periodic_task(text,uuid) from public,anon,authenticated;grant execute on function public.get_pilot_display_periodic_task(text,uuid) to anon,authenticated;


do $$declare fn text;s text;begin foreach fn in array array['public.export_pilot_class(uuid)','pilot_private.backup_class_export(uuid)'] loop s:=pg_get_functiondef(fn::regprocedure);s:=regexp_replace(s,$n$''schema_revision'',\s*[0-9]+$n$,$n$''schema_revision'',78$n$);execute s;end loop;end $$;
commit;
