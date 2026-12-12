begin;
-- Tombstones only prevent automatic re-import of an unused native monthly source.
-- They carry no student records and follow the class in private exports/backups.
alter table public.pilot_classes add column removed_periodic_sources text[] not null default '{}';
create function public.delete_empty_pilot_periodic_task(room uuid,task uuid,expected_version integer) returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.require_teacher();v public.pilot_custom_tasks%rowtype;
begin
 perform 1 from public.pilot_classes where id=room and owner_id=who and deleted_at is null and 'periodic_checks'=any(enabled_modules) for update;
 if not found then raise exception 'Class access denied' using errcode='42501';end if;
 select * into v from public.pilot_custom_tasks where id=task and class_id=room and kind='check' for update;
 if not found or not exists(select 1 from public.pilot_terms where id=v.term_id and class_id=room and active) then raise exception 'Current task required' using errcode='42501';end if;
 if expected_version is null or v.version<>expected_version then raise exception 'Task changed' using errcode='PT409';end if;
 if exists(select 1 from public.pilot_custom_checks where task_id=task) then raise exception 'Task has check history; archive instead' using errcode='23514';end if;
 if v.source_type='passport' then perform public.delete_empty_pilot_passport(room,v.source_key::uuid);
 elsif v.source_type='reading' then
 if exists(select 1 from public.pilot_reading_checks where class_id=room and term_id=v.term_id and kind=v.source_key) then raise exception 'Task has check history; archive instead' using errcode='23514';end if;
 update public.pilot_classes set removed_periodic_sources=array_append(removed_periodic_sources,v.term_id::text||':'||v.source_key) where id=room;
 elsif v.source_type is not null then raise exception 'Unsupported source' using errcode='23514';end if;
 delete from public.pilot_custom_tasks where id=task and class_id=room;
end $$;
revoke all on function public.delete_empty_pilot_periodic_task(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.delete_empty_pilot_periodic_task(uuid,uuid,integer) to authenticated;
do $$declare s text;needle text:='where t.class_id=room and ((''reading''=any(c.enabled_modules)';begin
 s:=pg_get_functiondef('pilot_private.register_task_sources(uuid)'::regprocedure);
 if position(needle in s)=0 then raise exception 'Unknown source registration';end if;
 execute replace(s,needle,'where t.class_id=room and not ((t.id::text||'':''||k.key)=any(c.removed_periodic_sources)) and ((''reading''=any(c.enabled_modules)');
end $$;
create function pilot_private.guard_deleted_periodic_source() returns trigger language plpgsql security definer set search_path='' as $$begin
 if exists(select 1 from public.pilot_classes where id=new.class_id and (new.term_id::text||':'||new.kind)=any(removed_periodic_sources)) then raise exception 'Reading source was removed' using errcode='42501';end if;return new;
end $$;
revoke all on function pilot_private.guard_deleted_periodic_source() from public,anon,authenticated;
create trigger guard_deleted_periodic_source before insert or update on public.pilot_reading_checks for each row execute function pilot_private.guard_deleted_periodic_source();
-- The teacher can open only their own active class. Existing device credentials
-- are reused only for that exact class; repeated opens do not consume more slots.
create function public.open_pilot_teacher_display(room uuid,existing_token text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.require_teacher();device public.pilot_display_devices%rowtype;created jsonb;
begin
 perform 1 from public.pilot_classes where id=room and owner_id=who and deleted_at is null for update;
 if not found then raise exception 'Class access denied' using errcode='42501';end if;
 if existing_token~'^[a-f0-9]{64}$' then
 select * into device from public.pilot_display_devices where class_id=room and token_hash=encode(sha256(convert_to(existing_token,'UTF8')),'hex') and revoked_at is null and expires_at>now();
 if found then return jsonb_build_object('token',existing_token,'expires_at',device.expires_at);end if;
 end if;
 created:=public.create_pilot_display_pairing(room,'老師電腦');
 return public.pair_pilot_display(created->>'code');
end $$;
revoke all on function public.open_pilot_teacher_display(uuid,text) from public,anon,authenticated;
grant execute on function public.open_pilot_teacher_display(uuid,text) to authenticated;
do $$declare fn text;s text;begin foreach fn in array array['public.export_pilot_class(uuid)','pilot_private.backup_class_export(uuid)'] loop s:=pg_get_functiondef(fn::regprocedure);s:=regexp_replace(s,$n$''schema_revision'',\s*[0-9]+$n$,$n$''schema_revision'',86$n$);execute s;end loop;end $$;
notify pgrst,'reload schema';
commit;
