-- Expand existing private class operations; preserve owner checks and class locks.
begin;
do $$
declare signature text;source text;patched text;
begin
 foreach signature in array array[
 'public.add_pilot_student(uuid,integer,text)',
 'public.restore_pilot_student(uuid)',
 'pilot_private.valid_duty_jobs(jsonb)',
 'public.publish_pilot_duty_plan(uuid,uuid,date,jsonb,jsonb,jsonb,integer,uuid)'] loop
 source:=pg_get_functiondef(signature::regprocedure);
 patched:=replace(replace(source,'>= 15','>= 35'),'between 1 and 15','between 1 and 35');
 if source=patched then raise exception 'Capacity patch target missing: %',signature;end if;
 execute patched;
 end loop;
 foreach signature in array array['public.export_pilot_class(uuid)','pilot_private.backup_class_export(uuid)'] loop
 source:=pg_get_functiondef(signature::regprocedure);
 if position($n$''schema_revision'',56$n$ in source)=0 then raise exception 'Unexpected export revision';end if;
 execute replace(source,$n$''schema_revision'',56$n$,$n$''schema_revision'',57$n$);
 end loop;
end $$;
alter table public.pilot_duty_assignments drop constraint pilot_duty_assignments_slot_check;
alter table public.pilot_duty_assignments add constraint pilot_duty_assignments_slot_check check(slot between 1 and 35);
notify pgrst,'reload schema';
commit;
