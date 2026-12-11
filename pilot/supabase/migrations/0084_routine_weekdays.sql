-- Edit when registered daily work occurs without re-keying any completed day.
begin;
do $$declare s text;begin
 s:=pg_get_functiondef('public.save_pilot_registered_task(uuid,uuid,jsonb,integer,boolean)'::regprocedure);
 if position('v.id,v.kind,v.cadence,v.weekdays,v.once_day' in s)=0 then raise exception 'Unexpected registered settings';end if;
 s:=replace(s,'(v.id,v.kind,v.cadence,v.weekdays,v.once_day,v.parent_required,v.student_complete,v.students) is distinct from (prior.id,prior.kind,prior.cadence,prior.weekdays,prior.once_day,prior.parent_required,prior.student_complete,prior.students)', '(v.id,v.kind,v.cadence,v.once_day,v.parent_required,v.student_complete,v.students) is distinct from (prior.id,prior.kind,prior.cadence,prior.once_day,prior.parent_required,prior.student_complete,prior.students) or (prior.source_type<>''routine'' and v.weekdays is distinct from prior.weekdays) or v.weekdays is null or not(v.weekdays<@array[0,1,2,3,4,5,6]) or cardinality(v.weekdays) not between 1 and 7 or array_position(v.weekdays,null) is not null or cardinality(v.weekdays)<>(select count(distinct x) from unnest(v.weekdays)x)');
 s:=replace(s,'(prior.name,prior.time_label,prior.coins,prior.archived,prior.source_reward_override) is not distinct from (btrim(v.name),v.time_label,v.coins,v.archived,use_fixed_reward)', '(prior.name,prior.time_label,prior.coins,prior.archived,prior.source_reward_override,prior.weekdays) is not distinct from (btrim(v.name),v.time_label,v.coins,v.archived,use_fixed_reward,v.weekdays)');
 s:=replace(s,'select * into v from jsonb_populate_record', 'if jsonb_typeof(definition->''weekdays'')<>''array'' or exists(select 1 from jsonb_array_elements(definition->''weekdays'') x where jsonb_typeof(x)<>''number'' or x::numeric<>trunc(x::numeric)) then raise exception ''Invalid weekdays'' using errcode=''23514'';end if; select * into v from jsonb_populate_record');
 s:=replace(s,'set name=btrim(v.name),time_label=v.time_label', 'set weekdays=v.weekdays,name=btrim(v.name),time_label=v.time_label');
 execute s;
 -- Protect the source transaction as well as the new editor; cancellation remains possible.
 s:=pg_get_functiondef('pilot_private.guard_registered_source()'::regprocedure);
 if position('return new;' in s)=0 then raise exception 'Unexpected source guard';end if;
 s:=replace(s,'then raise exception ''Task is disabled'' using errcode=''23514'';end if;return new;', 'then raise exception ''Task is disabled'' using errcode=''23514'';end if; if source=''routine'' and exists(select 1 from public.pilot_custom_tasks t where t.class_id=new.class_id and t.term_id=term and t.source_type=source and t.source_key=key and not(extract(dow from new.day)::integer=any(t.weekdays))) then raise exception ''Task is not scheduled on this day'' using errcode=''23514'';end if;return new;');
 if position('Task is not scheduled on this day' in s)=0 then raise exception 'Schedule guard missing';end if;execute s;
 s:=pg_get_functiondef('public.get_pilot_display_task_catalog(text)'::regprocedure);
 s:=replace(s,'''archived'',t.archived,', '''scheduled'',case when t.source_type=''routine'' then extract(dow from pilot_private.display_today())::integer=any(t.weekdays) else true end,''archived'',t.archived,');
 if position('''scheduled''' in s)=0 then raise exception 'Schedule display missing';end if;execute s;
end $$;
do $$declare fn text;s text;begin foreach fn in array array['public.export_pilot_class(uuid)','pilot_private.backup_class_export(uuid)'] loop s:=pg_get_functiondef(fn::regprocedure);s:=regexp_replace(s,$n$''schema_revision'',\s*[0-9]+$n$,$n$''schema_revision'',84$n$);execute s;end loop;end $$;
notify pgrst,'reload schema';
commit;
