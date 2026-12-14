begin;
-- Teacher-owned computers have a separate bounded pool; they must not consume
-- the five classroom whiteboard slots. Credential scope and expiry stay the same.
alter table public.pilot_display_devices add column purpose text not null default 'board' check(purpose in ('board','teacher'));
do $$declare fn text;s text;needle text:='class_id=target_class and revoked_at is null';begin
 foreach fn in array array['public.create_pilot_display_pairing(uuid,text)','public.create_pilot_display_pairing_short(uuid,text)'] loop
 s:=pg_get_functiondef(fn::regprocedure);if position(needle in s)=0 then raise exception 'Unknown device limit guard';end if;
 execute replace(s,needle,'class_id=target_class and purpose=''board'' and revoked_at is null');
 end loop;
end $$;
create or replace function public.open_pilot_teacher_display(room uuid,existing_token text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.require_teacher();device public.pilot_display_devices%rowtype;token text;expiry timestamptz:=now()+interval '90 days';
begin
 perform 1 from public.pilot_classes where id=room and owner_id=who and deleted_at is null for update;
 if not found then raise exception 'Class access denied' using errcode='42501';end if;
 if existing_token~'^[a-f0-9]{64}$' then
 select * into device from public.pilot_display_devices where class_id=room and token_hash=encode(sha256(convert_to(existing_token,'UTF8')),'hex') and revoked_at is null and expires_at>now();
 if found then return jsonb_build_object('token',existing_token,'expires_at',device.expires_at);end if;
 end if;
 if (select count(*) from public.pilot_display_devices where class_id=room)>=200 then raise exception 'Device history limit reached' using errcode='23514';end if;
 if (select count(*) from public.pilot_display_devices where class_id=room and purpose='teacher' and revoked_at is null and expires_at>now())>=5 then raise exception 'Teacher computer limit reached' using errcode='23514';end if;
 token:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
 insert into public.pilot_display_devices(class_id,name,purpose,code_expires_at,created_by,token_hash,paired_at,expires_at)
 values(room,'老師電腦','teacher',now(),who,encode(sha256(convert_to(token,'UTF8')),'hex'),now(),expiry);
 return jsonb_build_object('token',token,'expires_at',expiry);
end $$;
revoke all on function public.open_pilot_teacher_display(uuid,text) from public,anon,authenticated;
grant execute on function public.open_pilot_teacher_display(uuid,text) to authenticated;
-- Devices and credentials are excluded from business exports. No business schema
-- revision changes; existing revision86 snapshots remain valid and restorable.
notify pgrst,'reload schema';
commit;
