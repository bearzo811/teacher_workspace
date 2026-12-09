-- A contact book containing assignments exists even if no notes row was saved.
-- Preserve every existing module, device, attendance, day and revision guard.
begin;
do $$
declare reader regprocedure;definition text;target regprocedure;needle text;replacement text;
begin
 reader:=coalesce(to_regprocedure('pilot_private.display_contact_before_59(text,uuid)'),to_regprocedure('public.get_pilot_display_contact(text,uuid)'));
 definition:=pg_get_functiondef(reader);
 needle:=$n$'contact_exists',contact.class_id is not null$n$;
 if position(needle in definition)=0 then raise exception 'Unexpected contact presence definition';end if;
 execute replace(definition,needle,$n$'contact_exists',(contact.class_id is not null or jsonb_array_length(assigned)>0)$n$);
 foreach target in array array['public.complete_pilot_display_routine(text,uuid,text,uuid)'::regprocedure,'public.set_pilot_display_contact_task(text,uuid,text,boolean,boolean,timestamptz,uuid)'::regprocedure,'public.set_pilot_routine_check(uuid,uuid,uuid,date,text,boolean)'::regprocedure] loop
  definition:=pg_get_functiondef(target);
  if target='public.set_pilot_routine_check(uuid,uuid,uuid,date,text,boolean)'::regprocedure then
   needle:='exists(select 1 from public.pilot_contact_days where class_id=target_class and term_id=target_term and day=target_day)';
   replacement:='(exists(select 1 from public.pilot_contact_days where class_id=target_class and term_id=target_term and day=target_day) or exists(select 1 from public.pilot_assignments where class_id=target_class and term_id=target_term and contact_day=target_day and not archived))';
  else
   needle:='exists(select 1 from public.pilot_contact_days where class_id=classroom and term_id=term and day=today)';
   replacement:='(exists(select 1 from public.pilot_contact_days where class_id=classroom and term_id=term and day=today) or exists(select 1 from public.pilot_assignments where class_id=classroom and term_id=term and contact_day=today and not archived))';
  end if;
  if position(needle in definition)=0 then raise exception 'Unexpected contact guard: %',target;end if;
  execute replace(definition,needle,replacement);
 end loop;
end $$;
commit;
