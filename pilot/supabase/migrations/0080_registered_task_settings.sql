begin;
-- Source definitions are editable in the same workspace; original effects are the sole reward authority.
create function public.save_pilot_registered_task(room uuid,task uuid,definition jsonb,expected_version integer,use_fixed_reward boolean) returns integer language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.require_teacher();prior public.pilot_custom_tasks%rowtype;v public.pilot_custom_tasks%rowtype;result integer;begin
 perform 1 from public.pilot_classes where id=room and owner_id=who and deleted_at is null for update;if not found then raise exception 'Class access denied' using errcode='42501';end if;
 select * into prior from public.pilot_custom_tasks where id=task and class_id=room and source_type is not null for update;
 if not found or not exists(select 1 from public.pilot_terms where id=prior.term_id and active) or not exists(select 1 from public.pilot_classes where id=room and (case when prior.kind='routine' then 'life_tasks' else 'periodic_checks' end)=any(enabled_modules)) then raise exception 'Task access denied' using errcode='42501';end if;
 if definition is null or jsonb_typeof(definition)<>'object' or (select count(*) from jsonb_object_keys(definition))<>12 or not(definition ?& array['id','name','kind','cadence','weekdays','once_day','time_label','parent_required','student_complete','coins','students','archived']) or use_fixed_reward is null then raise exception 'Invalid task definition' using errcode='23514';end if;
 select * into v from jsonb_populate_record(null::public.pilot_custom_tasks,definition);
 if (v.id,v.kind,v.cadence,v.weekdays,v.once_day,v.parent_required,v.student_complete,v.students) is distinct from (prior.id,prior.kind,prior.cadence,prior.weekdays,prior.once_day,prior.parent_required,prior.student_complete,prior.students) or v.coins is null or v.coins not between 0 and 100 or char_length(btrim(v.name)) not between 1 and 60 or v.archived is null or v.time_label is null or char_length(v.time_label)>40 then raise exception 'Invalid source settings' using errcode='23514';end if;
 if exists(select 1 from public.pilot_custom_tasks where class_id=room and term_id=prior.term_id and kind=prior.kind and id<>task and not archived and not v.archived and lower(btrim(name))=lower(btrim(v.name)) and not(source_type='return' or prior.source_type='return')) then raise exception 'Task name already exists' using errcode='23514';end if;
 if (prior.name,prior.time_label,prior.coins,prior.archived,prior.source_reward_override) is not distinct from (btrim(v.name),v.time_label,v.coins,v.archived,use_fixed_reward) then return prior.version;end if;
 if prior.version<>expected_version then raise exception 'Task changed' using errcode='PT409';end if;
 update public.pilot_custom_tasks set name=btrim(v.name),time_label=v.time_label,coins=v.coins,archived=v.archived,source_reward_override=use_fixed_reward,version=version+1,updated_at=now() where id=task returning version into result;
 if prior.source_type='passport' then update public.pilot_passports set name=btrim(v.name),archived=v.archived where id=prior.source_key::uuid and class_id=room;
 elsif prior.source_type='reading' then update public.pilot_classes set reading_kinds_version=reading_kinds_version+1,reading_kinds=case when v.archived then array_remove(reading_kinds,prior.source_key) else array(select distinct x from unnest(reading_kinds||array[prior.source_key])x order by x) end where id=room;end if;
 return result;
end $$;
revoke all on function public.save_pilot_registered_task(uuid,uuid,jsonb,integer,boolean) from public,anon,authenticated;grant execute on function public.save_pilot_registered_task(uuid,uuid,jsonb,integer,boolean) to authenticated;
-- New-format teacher check commands dispatch exactly once to the source transaction.
alter function public.set_pilot_custom_check(uuid,uuid,uuid,date,text,integer) rename to set_custom_check_before_80;
alter function public.set_custom_check_before_80(uuid,uuid,uuid,date,text,integer) set schema pilot_private;
revoke all on function pilot_private.set_custom_check_before_80(uuid,uuid,uuid,date,text,integer) from public,anon,authenticated;
create function public.set_pilot_custom_check(room uuid,task uuid,student uuid,day date,new_status text,expected_version integer) returns integer language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.require_teacher();t public.pilot_custom_tasks%rowtype;c public.pilot_custom_checks%rowtype;week integer;begin
 perform 1 from public.pilot_classes where id=room and owner_id=who and deleted_at is null for update;if not found then raise exception 'Class access denied' using errcode='42501';end if;
 select * into t from public.pilot_custom_tasks where id=task and class_id=room;
 if t.source_type is null then return pilot_private.set_custom_check_before_80(room,task,student,day,new_status,expected_version);end if;
 if t.archived or not exists(select 1 from public.pilot_terms where id=t.term_id and active) or not exists(select 1 from public.pilot_classes where id=room and (case when t.kind='routine' then 'life_tasks' else 'periodic_checks' end)=any(enabled_modules)) or not(student=any(t.students)) or new_status not in ('missing','done') or new_status is null or expected_version is null or expected_version<0 then raise exception 'Task access denied' using errcode='42501';end if;
 select * into c from public.pilot_custom_checks where task_id=task and student_id=student and period=pilot_private.custom_period(t,day) for update;
 if c.status=new_status then return c.version;end if;if coalesce(c.version,0)<>expected_version then raise exception 'Check changed' using errcode='PT409';end if;
 if t.source_type='routine' then perform public.set_pilot_routine_check(room,t.term_id,student,day,t.source_key,new_status='done');
 elsif t.source_type='return' then if day<>t.once_day then raise exception 'Return date mismatch' using errcode='23514';end if;perform public.set_pilot_return_check(room,student,day,split_part(t.source_key,':',2),new_status='done');
 elsif t.source_type='passport' then select ((day-(start_date-(extract(isodow from start_date)::integer-1)))/7)+1 into week from public.pilot_terms where id=t.term_id;perform public.set_pilot_passport_check(room,t.source_key::uuid,student,week,new_status='done');
 else perform public.set_pilot_reading_check(room,t.term_id,student,t.source_key,date_trunc('month',day)::date,case when new_status='done' then 'completed' else 'not_started' end);end if;
 return (select version from public.pilot_custom_checks where task_id=task and student_id=student and period=pilot_private.custom_period(t,day));
end $$;
revoke all on function public.set_pilot_custom_check(uuid,uuid,uuid,date,text,integer) from public,anon,authenticated;grant execute on function public.set_pilot_custom_check(uuid,uuid,uuid,date,text,integer) to authenticated;
alter table public.pilot_passport_reward_effects add column task_reward_override integer check(task_reward_override between 0 and 100);
-- One lookup used only when a source effect is first created, never on historical import or undo.
create function pilot_private.registered_reward(room uuid,term uuid,source text,key text,fallback integer) returns integer language sql stable security definer set search_path='' as $$select coalesce((select coins from public.pilot_custom_tasks where class_id=room and (term_id=term or (term is null and exists(select 1 from public.pilot_terms p where p.id=term_id and p.active))) and source_type=source and source_key=key and source_reward_override),fallback)$$;
revoke all on function pilot_private.registered_reward(uuid,uuid,text,text,integer) from public,anon,authenticated;
do $$declare s text;begin
 s:=pg_get_functiondef('pilot_private.apply_routine_reward()'::regprocedure);
 if position('(rules.rules->>''routine_coins'')::integer' in s)=0 then raise exception 'Unexpected routine reward engine';end if;
 s:=replace(s,'(rules.rules->>''routine_coins'')::integer', $q$pilot_private.registered_reward(new.class_id,null,case when TG_TABLE_NAME='pilot_return_checks' then 'return' else 'routine' end,case when TG_TABLE_NAME='pilot_return_checks' then new.day::text||':'||new.task_key else new.task_key end,(rules.rules->>'routine_coins')::integer)$q$);execute s;
 s:=pg_get_functiondef('pilot_private.apply_reading_reward()'::regprocedure);
 if position('(rules.rules->>case when new.kind=' in s)=0 then raise exception 'Unexpected reading reward engine';end if;
 s:=replace(s,$q$(rules.rules->>case when new.kind='newspaper' then 'reading_newspaper_coins' else 'reading_reflection_coins' end)::integer$q$,$q$pilot_private.registered_reward(new.class_id,new.term_id,'reading',new.kind,(rules.rules->>case when new.kind='newspaper' then 'reading_newspaper_coins' else 'reading_reflection_coins' end)::integer)$q$);execute s;
 s:=pg_get_functiondef('pilot_private.apply_passport_reward()'::regprocedure);
 if position('amount:=pilot_private.passport_reward_coins' in s)=0 then raise exception 'Unexpected passport reward engine';end if;
 s:=replace(s,'week_start,week_end,completed_on)','week_start,week_end,completed_on,task_reward_override)');
 s:=replace(s,'version,first_day,last_day,reward_day) returning * into effect;', $q$version,first_day,last_day,reward_day,pilot_private.registered_reward(new.class_id,passport.term_id,'passport',new.passport_id::text,null)) returning * into effect;$q$);
 s:=replace(s,'amount:=pilot_private.passport_reward_coins(effect.week_start,effect.week_end,reward_day,rules);', $q$amount:=coalesce(effect.task_reward_override,pilot_private.passport_reward_coins(effect.week_start,effect.week_end,reward_day,rules));$q$);execute s;
end $$;
-- A retired source cannot be completed through old teacher/whiteboard endpoints either.
create function pilot_private.guard_registered_source() returns trigger language plpgsql security definer set search_path='' as $$
declare source text;key text;term uuid;begin
 if TG_TABLE_NAME='pilot_reading_checks' then if new.status<>'completed' then return new;end if;source:='reading';key:=new.kind;term:=new.term_id;
 else if not new.completed then return new;end if;
 if TG_TABLE_NAME='pilot_routine_checks' then source:='routine';key:=new.task_key;term:=new.term_id;
 elsif TG_TABLE_NAME='pilot_return_checks' then source:='return';key:=new.day::text||':'||new.task_key;
 else source:='passport';key:=new.passport_id::text;end if;end if;
 if exists(select 1 from public.pilot_custom_tasks where class_id=new.class_id and source_type=source and source_key=key and (term is null or term_id=term) and archived) then raise exception 'Task is disabled' using errcode='23514';end if;return new;
end $$;
revoke all on function pilot_private.guard_registered_source() from public,anon,authenticated;
create trigger registered_routine_guard before insert or update on public.pilot_routine_checks for each row execute function pilot_private.guard_registered_source();
create trigger registered_return_guard before insert or update on public.pilot_return_checks for each row execute function pilot_private.guard_registered_source();
create trigger registered_passport_guard before insert or update on public.pilot_passport_checks for each row execute function pilot_private.guard_registered_source();
create trigger registered_reading_guard before insert or update on public.pilot_reading_checks for each row execute function pilot_private.guard_registered_source();
create function pilot_private.register_changed_task_sources() returns trigger language plpgsql security definer set search_path='' as $$begin
 if TG_TABLE_NAME='pilot_return_days' and TG_OP='UPDATE' then if new.enabled is distinct from old.enabled then update public.pilot_custom_tasks set archived=not new.enabled,version=version+1,updated_at=now() where class_id=new.class_id and source_type='return' and once_day=new.day and archived is distinct from not new.enabled;end if;end if;
 if TG_TABLE_NAME='pilot_classes' then perform pilot_private.register_task_sources(new.id);else perform pilot_private.register_task_sources(new.class_id);end if;return new;
end $$;
revoke all on function pilot_private.register_changed_task_sources() from public,anon,authenticated;
create trigger register_term_tasks after insert on public.pilot_terms for each row execute function pilot_private.register_changed_task_sources();
create trigger register_passport_tasks after insert or update on public.pilot_passports for each row execute function pilot_private.register_changed_task_sources();
create trigger register_return_tasks after insert or update on public.pilot_return_days for each row execute function pilot_private.register_changed_task_sources();
create trigger register_roster_tasks after insert or update of deleted_at on public.pilot_students for each row execute function pilot_private.register_changed_task_sources();
create trigger register_class_tasks after update of enabled_modules,reading_kinds on public.pilot_classes for each row execute function pilot_private.register_changed_task_sources();
do $$declare s text;begin
 s:=pg_get_functiondef('public.copy_pilot_term_setup(uuid,uuid,uuid,text[])'::regprocedure);
 s:=replace(s,'public.pilot_custom_tasks where term_id=target','public.pilot_custom_tasks where term_id=target and source_type is null');
 s:=replace(s,$q$term_id=source and not archived and cadence<>'once'$q$, $q$term_id=source and source_type is null and not archived and cadence<>'once'$q$);execute s;
end $$;
-- The paired device receives public names/state only. No rules, notes or archived student data.
create function public.get_pilot_display_task_catalog(device_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare room uuid:=pilot_private.require_display(device_token);begin
 return coalesce((select jsonb_agg(jsonb_build_object('source',source_type,'key',source_key,'name',t.name,'archived',t.archived,'once_day',t.once_day)) from public.pilot_custom_tasks t join public.pilot_terms p on p.id=t.term_id and p.class_id=t.class_id and p.active where t.class_id=room and source_type is not null and exists(select 1 from public.pilot_classes c where c.id=room and (case when t.kind='routine' then 'life_tasks' else 'periodic_checks' end)=any(c.enabled_modules))),'[]'::jsonb);
end $$;
revoke all on function public.get_pilot_display_task_catalog(text) from public,anon,authenticated;grant execute on function public.get_pilot_display_task_catalog(text) to anon,authenticated;
do $$declare fn text;s text;begin foreach fn in array array['public.export_pilot_class(uuid)','pilot_private.backup_class_export(uuid)'] loop s:=pg_get_functiondef(fn::regprocedure);s:=regexp_replace(s,$n$''schema_revision'',\s*[0-9]+$n$,$n$''schema_revision'',80$n$);execute s;end loop;end $$;
commit;
