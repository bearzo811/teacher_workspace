-- Unified teacher-facing task groups, with original transaction sources retained.
begin;
alter table public.pilot_classes drop constraint pilot_known_modules;
alter table public.pilot_classes add constraint pilot_known_modules check(enabled_modules <@ array['base','contact','homework','routines','duty','passport','reading','rewards','levels','backpack','shop','collections','seating','notes','checklists','life_tasks','periodic_checks']::text[] and array_position(enabled_modules,null) is null);
update public.pilot_classes set enabled_modules=enabled_modules||case when enabled_modules && array['routines','checklists'] then array['life_tasks'] else array[]::text[] end||case when enabled_modules && array['passport','reading','checklists'] then array['periodic_checks'] else array[]::text[] end||case when enabled_modules && array['routines','passport','reading'] and not('checklists'=any(enabled_modules)) then array['checklists'] else array[]::text[] end;
do $$declare s text;begin
 s:=pg_get_functiondef('pilot_private.feature_selection(text[])'::regprocedure);
 s:=replace(s,'''notes'',''checklists''','''notes'',''checklists'',''life_tasks'',''periodic_checks''');
 s:=replace(s,'result:=selected||array[''base''];',$n$result:=selected||array['base'];
 if 'life_tasks'=any(selected) then result:=result||array['routines','checklists'];end if;
 if 'periodic_checks'=any(selected) then result:=result||array['checklists'];end if;
 if 'routines'=any(selected) then result:=result||array['life_tasks','checklists'];end if;
 if selected && array['passport','reading'] then result:=result||array['periodic_checks','checklists'];end if;
 if 'checklists'=any(selected) and not(selected && array['life_tasks','periodic_checks']) then result:=result||array['life_tasks','periodic_checks'];end if;$n$);execute s;
end $$;
create temporary table pilot_task_merge_guard on commit drop as select (select md5(coalesce(string_agg(to_jsonb(b)::text,',' order by class_id,student_id),'')) from public.pilot_reward_balances b) balance_hash,(select count(*) from public.pilot_reward_ledger) ledger_count;
-- Remember legacy sources across group disable / re-enable, without reopening reward switches.
create table public.pilot_task_group_capabilities(class_id uuid primary key references public.pilot_classes(id) on delete cascade,legacy_modules text[] not null check(legacy_modules<@array['routines','passport','reading']::text[]));
alter table public.pilot_task_group_capabilities enable row level security;revoke all on public.pilot_task_group_capabilities from public,anon,authenticated;
insert into public.pilot_task_group_capabilities(class_id,legacy_modules) select id,array(select m from unnest(enabled_modules)m where m=any(array['routines','passport','reading'])) from public.pilot_classes;
alter function public.configure_pilot_modules(uuid,text[]) rename to configure_modules_before_77;
alter function public.configure_modules_before_77(uuid,text[]) set schema pilot_private;
revoke all on function pilot_private.configure_modules_before_77(uuid,text[]) from public,anon,authenticated;
create function public.configure_pilot_modules(target_class uuid,selected_modules text[]) returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.require_teacher();prior text[];remembered text[];next_modules text[]:=pilot_private.feature_selection(selected_modules);begin
 select enabled_modules into prior from public.pilot_classes where id=target_class and owner_id=who and deleted_at is null for update;if not found then raise exception 'Class access denied' using errcode='42501';end if;
 select legacy_modules into remembered from public.pilot_task_group_capabilities where class_id=target_class;
 if 'periodic_checks'=any(next_modules) then next_modules:=next_modules||array(select x from unnest(coalesce(remembered,array[]::text[]))x where x in ('reading','passport'));end if;
 select array_agg(distinct x order by x) into remembered from unnest(coalesce(remembered,array[]::text[])||prior||next_modules)x where x=any(array['routines','passport','reading']);
 insert into public.pilot_task_group_capabilities values(target_class,coalesce(remembered,array[]::text[])) on conflict(class_id) do update set legacy_modules=excluded.legacy_modules;
 perform pilot_private.configure_modules_before_77(target_class,pilot_private.feature_selection(next_modules));
end $$;
revoke all on function public.configure_pilot_modules(uuid,text[]) from public,anon,authenticated;grant execute on function public.configure_pilot_modules(uuid,text[]) to authenticated;

-- Preserve exact pre-conversion rows, including timestamps. No completion or ledger is copied.
create table public.pilot_task_state_archive(class_id uuid not null references public.pilot_classes(id) on delete cascade,source text not null,row_key text not null,original jsonb not null,converted_at timestamptz not null default now(),primary key(class_id,source,row_key));
alter table public.pilot_task_state_archive enable row level security;
revoke all on public.pilot_task_state_archive from public,anon,authenticated;grant select on public.pilot_task_state_archive to authenticated;
create policy task_archive_owner on public.pilot_task_state_archive for select to authenticated using(exists(select 1 from public.pilot_classes c where c.id=class_id));
insert into public.pilot_task_state_archive(class_id,source,row_key,original) select class_id,'reading',concat_ws(':',term_id,student_id,kind,month),to_jsonb(r) from public.pilot_reading_checks r where status='missing_parent';
insert into public.pilot_task_state_archive(class_id,source,row_key,original) select class_id,'custom_check',concat_ws(':',task_id,student_id,period),to_jsonb(c) from public.pilot_custom_checks c where status='parent';
insert into public.pilot_task_state_archive(class_id,source,row_key,original) select class_id,'custom_task',id::text,to_jsonb(t) from public.pilot_custom_tasks t where parent_required;
update public.pilot_reading_checks set status='not_started' where status='missing_parent';
update public.pilot_custom_checks set status='missing',version=version+1,updated_at=now() where status='parent';
update public.pilot_custom_tasks set parent_required=false,version=version+1,updated_at=now() where parent_required;
alter table public.pilot_reading_checks add constraint pilot_reading_binary check(status in ('not_started','completed'));
alter table public.pilot_custom_checks add constraint pilot_custom_binary check(status in ('missing','done'));
alter table public.pilot_custom_tasks add constraint pilot_no_parent_mode check(not parent_required);
-- Keep all newer reward cycle logic; reject hidden third states and cross-group writes.
do $$declare s text;begin
 s:=pg_get_functiondef('pilot_private.set_custom_check(uuid,uuid,uuid,date,text,integer,uuid,uuid)'::regprocedure);
 s:=replace(s,'select * into t from public.pilot_custom_tasks',$n$if new_status is null or new_status not in ('missing','done') then raise exception 'Binary status required' using errcode='23514';end if;
 select * into t from public.pilot_custom_tasks$n$);
 s:=replace(s,$n$'checklists'=any(enabled_modules)$n$,$n$'checklists'=any(enabled_modules) and (case when t.kind='routine' then 'life_tasks' else 'periodic_checks' end)=any(enabled_modules)$n$);execute s;
 s:=pg_get_functiondef('public.get_pilot_display_custom_tasks(text,uuid)'::regprocedure);execute replace(s,$n$'checklists'=any(enabled_modules)$n$,$n$'life_tasks'=any(enabled_modules)$n$);
 s:=pg_get_functiondef('public.save_pilot_custom_task(uuid,uuid,uuid,jsonb,integer)'::regprocedure);
 s:=replace(s,'v.id:=task;v.class_id:=room;v.term_id:=term;',$n$v.id:=task;v.class_id:=room;v.term_id:=term;
 if v.parent_required or not exists(select 1 from public.pilot_classes where id=room and (case when v.kind='routine' then 'life_tasks' else 'periodic_checks' end)=any(enabled_modules)) then raise exception 'Task group access denied' using errcode='42501';end if;
 if not v.archived and exists(select 1 from public.pilot_custom_tasks x where x.class_id=room and x.term_id=term and x.kind=v.kind and x.id<>task and not x.archived and lower(btrim(x.name))=lower(btrim(v.name))) then raise exception 'Task name already exists' using errcode='23514';end if;
 if not v.archived and v.kind='routine' and v.name=any(array['上午打掃','抄聯絡簿','午餐刷牙','刷牙','中午打掃','交暑假作業']) then raise exception 'Use the existing life task' using errcode='23514';end if;
 if not v.archived and v.kind='check' and (exists(select 1 from public.pilot_passports p where p.class_id=room and p.term_id=term and not p.archived and lower(btrim(p.name))=lower(btrim(v.name))) or (v.name=any(array['讀報','閱讀心得']) and exists(select 1 from public.pilot_classes where id=room and 'reading'=any(enabled_modules)))) then raise exception 'Use the existing periodic check' using errcode='23514';end if;$n$);execute s;
end $$;
do $$declare fn text;s text;begin foreach fn in array array['public.export_pilot_class(uuid)','pilot_private.backup_class_export(uuid)'] loop s:=pg_get_functiondef(fn::regprocedure);s:=replace(s,'''pilot_custom_tasks'',''pilot_custom_checks''','''pilot_task_group_capabilities'',''pilot_task_state_archive'',''pilot_custom_tasks'',''pilot_custom_checks''');s:=regexp_replace(s,$n$''schema_revision'',\s*[0-9]+$n$,$n$''schema_revision'',77$n$);execute s;end loop;end $$;
do $$begin if exists(select 1 from pilot_task_merge_guard where balance_hash is distinct from (select md5(coalesce(string_agg(to_jsonb(b)::text,',' order by class_id,student_id),'')) from public.pilot_reward_balances b) or ledger_count<>(select count(*) from public.pilot_reward_ledger)) then raise exception 'Task migration must not change balances or ledger';end if;end $$;
commit;
