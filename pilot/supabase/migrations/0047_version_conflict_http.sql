-- Business version conflicts are HTTP 409, never serialization failures.
-- 40001 can cause PostgREST 14 to retry a permanently stale request forever.
-- Keep all function signatures, grants, ownership checks and business logic.
begin;
do $$
declare signature text; target regprocedure; definition text;
begin
 foreach signature in array array[
  'public.save_pilot_debt_preference(uuid,uuid,uuid,text[],boolean,integer)',
  'public.save_pilot_display_settings(uuid,integer,text[],integer)',
  'public.publish_pilot_duty_plan(uuid,uuid,date,jsonb,jsonb,jsonb,integer,uuid)',
  'public.claim_pilot_display_duty(text,uuid,uuid,uuid,integer)',
  'public.review_pilot_duty_cover(uuid,uuid,integer,text,uuid)',
  'public.set_pilot_lunch_media(uuid,text,text,integer,uuid)',
  'public.change_pilot_class_state(uuid,text,timestamp with time zone,uuid,text)',
  'public.activate_pilot_term_checked(uuid,uuid)'
 ] loop
  target:=to_regprocedure(signature);
  if target is null then raise exception 'Missing version-conflict prerequisite: %',signature; end if;
  definition:=pg_get_functiondef(target);
  if position('errcode=''40001''' in definition)>0 then
   execute replace(definition,'errcode=''40001''','errcode=''PT409''');
  elsif position('errcode=''PT409''' in definition)=0 then
   raise exception 'Unexpected version-conflict definition: %',signature;
  end if;
 end loop;
end;
$$;
notify pgrst,'reload schema';
commit;
