-- Independent custom tasks; teacher checks stay separate from homework and attendance.
begin;
alter table public.pilot_classes drop constraint pilot_known_modules;
alter table public.pilot_classes add constraint pilot_known_modules check(enabled_modules <@ array['base','contact','homework','routines','duty','passport','reading','rewards','levels','backpack','shop','collections','seating','notes','checklists']::text[] and array_position(enabled_modules,null) is null);
do $$declare s text;begin if to_regprocedure('pilot_private.feature_selection(text[])') is null then return;end if;s:=pg_get_functiondef('pilot_private.feature_selection(text[])'::regprocedure);execute replace(s,'''collections'',''seating'',''notes''','''collections'',''seating'',''notes'',''checklists''');end $$;
create table public.pilot_custom_tasks(
 id uuid primary key,class_id uuid not null references public.pilot_classes(id) on delete cascade,term_id uuid not null,name text not null check(char_length(btrim(name)) between 1 and 80),
 kind text not null check(kind in ('routine','check')),cadence text not null check(cadence in ('daily','weekly','monthly','once')),weekdays integer[] not null default array[1,2,3,4,5] check(weekdays<@array[0,1,2,3,4,5,6] and cardinality(weekdays) between 1 and 7 and array_position(weekdays,null) is null),
 once_day date,time_label text not null default '' check(char_length(time_label)<=40),parent_required boolean not null default false,student_complete boolean not null default false,
 coins integer not null default 0 check(coins between 0 and 100),students uuid[] not null check(cardinality(students)<=35 and array_position(students,null) is null),archived boolean not null default false,version integer not null check(version>0),updated_at timestamptz not null default now(),
 unique(class_id,id),foreign key(class_id,term_id) references public.pilot_terms(class_id,id) on delete cascade,
 check((cadence='once')=(once_day is not null)),check(not student_complete or (kind='routine' and cadence='daily' and not parent_required))
);
create table public.pilot_custom_checks(
 class_id uuid not null,task_id uuid not null,student_id uuid not null,period date not null,status text not null check(status in ('missing','parent','done')),version integer not null,
 reward_amount integer,coin_net integer not null default 0,updated_at timestamptz not null default now(),primary key(task_id,student_id,period),
 foreign key(class_id,task_id) references public.pilot_custom_tasks(class_id,id) on delete cascade,foreign key(class_id,student_id) references public.pilot_students(class_id,id) on delete cascade
);
alter table public.pilot_custom_tasks enable row level security;alter table public.pilot_custom_checks enable row level security;
revoke all on public.pilot_custom_tasks,public.pilot_custom_checks from public,anon,authenticated;grant select on public.pilot_custom_tasks,public.pilot_custom_checks to authenticated;
create policy custom_task_owner on public.pilot_custom_tasks for select to authenticated using(exists(select 1 from public.pilot_classes c where c.id=class_id));
create policy custom_check_owner on public.pilot_custom_checks for select to authenticated using(exists(select 1 from public.pilot_classes c where c.id=class_id));
create function public.save_pilot_custom_task(room uuid,task uuid,term uuid,definition jsonb,expected_version integer) returns integer language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.require_teacher();prior public.pilot_custom_tasks%rowtype;v public.pilot_custom_tasks%rowtype;begin
 perform 1 from public.pilot_classes where id=room and owner_id=who and deleted_at is null and 'checklists'=any(enabled_modules) for update;if not found then raise exception 'Class access denied' using errcode='42501';end if;
 if definition is null or jsonb_typeof(definition)<>'object' or (select count(*) from jsonb_object_keys(definition))<>12 or not(definition ?& array['name','kind','cadence','weekdays','once_day','time_label','parent_required','student_complete','coins','students','archived','id']) or definition->>'id'<>task::text or expected_version is null or expected_version<0 then raise exception 'Invalid task definition' using errcode='23514';end if;
 if jsonb_typeof(definition->'coins')<>'number' or (definition->>'coins')::numeric<>trunc((definition->>'coins')::numeric) or jsonb_typeof(definition->'weekdays')<>'array' or exists(select 1 from jsonb_array_elements(definition->'weekdays') x where jsonb_typeof(x)<>'number' or x::numeric<>trunc(x::numeric)) then raise exception 'Invalid numeric settings' using errcode='23514';end if;
 select * into v from jsonb_populate_record(null::public.pilot_custom_tasks,definition);v.id:=task;v.class_id:=room;v.term_id:=term;
 if not exists(select 1 from public.pilot_terms where id=term and class_id=room and active) then raise exception 'Current term required' using errcode='42501';end if;
 if v.cadence='once' and not exists(select 1 from public.pilot_terms where id=term and v.once_day between start_date and end_date) then raise exception 'Date outside term' using errcode='23514';end if;
 if cardinality(v.students)<>(select count(distinct x) from unnest(v.students) x) or exists(select 1 from unnest(v.students) x where not exists(select 1 from public.pilot_students where id=x and class_id=room and deleted_at is null)) then raise exception 'Invalid task students' using errcode='23514';end if;
 select * into prior from public.pilot_custom_tasks where id=task for update;if found then
 if prior.class_id<>room or prior.term_id<>term then raise exception 'Task access denied' using errcode='42501';end if;
 if (to_jsonb(prior)-array['class_id','term_id','version','updated_at'])=definition then return prior.version;end if;
 if prior.version<>expected_version then raise exception 'Task changed' using errcode='PT409';end if;
 if (prior.kind,prior.cadence,prior.once_day,prior.parent_required) is distinct from (v.kind,v.cadence,v.once_day,v.parent_required) and exists(select 1 from public.pilot_custom_checks where task_id=task) then raise exception 'Existing checks require a new task for different schedule' using errcode='23514';end if;
 else if expected_version<>0 or v.archived or (select count(*) from public.pilot_custom_tasks where class_id=room and term_id=term)>=100 then raise exception 'Invalid new task' using errcode='23514';end if;end if;
 v.version:=coalesce(prior.version,0)+1;
 insert into public.pilot_custom_tasks(id,class_id,term_id,name,kind,cadence,weekdays,once_day,time_label,parent_required,student_complete,coins,students,archived,version)
 values(v.id,room,term,v.name,v.kind,v.cadence,v.weekdays,v.once_day,v.time_label,v.parent_required,v.student_complete,v.coins,v.students,v.archived,v.version)
 on conflict(id) do update set name=excluded.name,kind=excluded.kind,cadence=excluded.cadence,weekdays=excluded.weekdays,once_day=excluded.once_day,time_label=excluded.time_label,parent_required=excluded.parent_required,student_complete=excluded.student_complete,coins=excluded.coins,students=excluded.students,archived=excluded.archived,version=excluded.version,updated_at=now();return v.version;
end $$;
create function pilot_private.custom_period(t public.pilot_custom_tasks,d date) returns date language sql stable set search_path='' as $$select case t.cadence when 'daily' then d when 'weekly' then date_trunc('week',d)::date when 'monthly' then date_trunc('month',d)::date else t.once_day end$$;
create function pilot_private.set_custom_check(room uuid,task uuid,student uuid,day date,new_status text,expected_version integer,actor uuid,device uuid default null) returns integer language plpgsql security definer set search_path='' as $$
declare t public.pilot_custom_tasks%rowtype;prior public.pilot_custom_checks%rowtype;p date;v integer;amount integer;delta integer;actual integer;begin
 select * into t from public.pilot_custom_tasks where id=task and class_id=room and not archived;
 if not found or not exists(select 1 from public.pilot_terms where id=t.term_id and class_id=room and active and day between start_date and end_date) or not exists(select 1 from public.pilot_classes where id=room and deleted_at is null and 'checklists'=any(enabled_modules)) then raise exception 'Task access denied' using errcode='42501';end if;
 if new_status is null or new_status not in ('missing','parent','done') or (new_status='parent' and not t.parent_required) or expected_version is null or expected_version<0 or not(student=any(t.students)) or not exists(select 1 from public.pilot_students where id=student and class_id=room and deleted_at is null) then raise exception 'Invalid task check' using errcode='23514';end if;
 if t.kind='routine' and (not pilot_private.is_school_day(t.term_id,day) or not(extract(dow from day)::integer=any(t.weekdays)) or exists(select 1 from public.pilot_attendance where class_id=room and student_id=student and pilot_attendance.day=set_custom_check.day and absent)) then raise exception 'No routine today or student absent' using errcode='23514';end if;
 if t.cadence='once' and day<>t.once_day then raise exception 'Task date mismatch' using errcode='23514';end if;
 p:=pilot_private.custom_period(t,day);select * into prior from public.pilot_custom_checks where task_id=task and student_id=student and period=p for update;
 if prior.status=new_status then return prior.version;end if;if coalesce(prior.version,0)<>expected_version then raise exception 'Check changed' using errcode='PT409';end if;
 if device is not null and (not t.student_complete or day<>pilot_private.reward_today()) then raise exception 'Teacher confirmation required' using errcode='42501';end if;
 amount:=prior.reward_amount;if amount is null and new_status='done' and day=pilot_private.reward_today() and exists(select 1 from public.pilot_classes where id=room and 'rewards'=any(enabled_modules)) then amount:=t.coins;end if;
 delta:=(case when new_status='done' then coalesce(amount,0) else 0 end)-coalesce(prior.coin_net,0);actual:=0;
 if delta<>0 then
 insert into public.pilot_reward_ledger(class_id,student_id,request_id,coin_delta,xp_delta,reason,actor_id,actor_kind,device_id) values(room,student,gen_random_uuid(),delta,0,case when new_status='done' then '自訂任務完成：' else '自訂任務取消：' end||t.name,actor,case when device is null then 'teacher' else 'device' end,device) returning coin_delta into actual;
 update public.pilot_reward_balances set coin_net=coin_net+actual where class_id=room and student_id=student;
 end if;
 v:=coalesce(prior.version,0)+1;insert into public.pilot_custom_checks(class_id,task_id,student_id,period,status,version,reward_amount,coin_net) values(room,task,student,p,new_status,v,amount,coalesce(prior.coin_net,0)+actual)
 on conflict(task_id,student_id,period) do update set status=excluded.status,version=excluded.version,reward_amount=excluded.reward_amount,coin_net=excluded.coin_net,updated_at=now();return v;
end $$;
create function public.set_pilot_custom_check(room uuid,task uuid,student uuid,day date,new_status text,expected_version integer) returns integer language plpgsql security definer set search_path='' as $$declare who uuid:=pilot_private.require_teacher();begin perform 1 from public.pilot_classes where id=room and owner_id=who and deleted_at is null for update;if not found then raise exception 'Class access denied' using errcode='42501';end if;return pilot_private.set_custom_check(room,task,student,day,new_status,expected_version,who);end $$;
revoke all on function public.save_pilot_custom_task(uuid,uuid,uuid,jsonb,integer),public.set_pilot_custom_check(uuid,uuid,uuid,date,text,integer) from public,anon,authenticated;grant execute on function public.save_pilot_custom_task(uuid,uuid,uuid,jsonb,integer),public.set_pilot_custom_check(uuid,uuid,uuid,date,text,integer) to authenticated;
revoke all on function pilot_private.custom_period(public.pilot_custom_tasks,date),pilot_private.set_custom_check(uuid,uuid,uuid,date,text,integer,uuid,uuid) from public,anon,authenticated;
do $$declare fn text;s text;begin foreach fn in array array['public.export_pilot_class(uuid)','pilot_private.backup_class_export(uuid)'] loop s:=pg_get_functiondef(fn::regprocedure);if position('''pilot_teacher_tools'',''pilot_gradebooks''' in s)=0 then raise exception 'Unexpected export';end if;s:=replace(s,'''pilot_teacher_tools'',''pilot_gradebooks''','''pilot_custom_tasks'',''pilot_custom_checks'',''pilot_teacher_tools'',''pilot_gradebooks''');s:=regexp_replace(s,$n$''schema_revision'',\s*[0-9]+$n$,$n$''schema_revision'',70$n$);execute s;end loop;end $$;
create function public.get_pilot_display_custom_tasks(device_token text,selected_student uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare room uuid:=pilot_private.require_display(device_token);today date:=pilot_private.reward_today();term uuid;absent boolean;begin
 if not exists(select 1 from public.pilot_classes where id=room and 'checklists'=any(enabled_modules)) then raise exception 'Module disabled' using errcode='42501';end if;
 select id into term from public.pilot_terms where class_id=room and active and today between start_date and end_date;
 if selected_student is not null and not exists(select 1 from public.pilot_students where id=selected_student and class_id=room and deleted_at is null) then raise exception 'Student access denied' using errcode='42501';end if;
 absent:=exists(select 1 from public.pilot_attendance where class_id=room and student_id=selected_student and day=today and pilot_attendance.absent);
 return jsonb_build_object('day',today,'absent',absent,'students',coalesce((select jsonb_agg(jsonb_build_object('id',id,'seat',seat,'name',name) order by seat) from public.pilot_students where class_id=room and deleted_at is null),'[]'::jsonb),'tasks',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'name',t.name,'time_label',t.time_label,'version',t.version,'completed',coalesce(c.status='done',false),'check_version',coalesce(c.version,0)) order by t.time_label,t.name,t.id) from public.pilot_custom_tasks t left join public.pilot_custom_checks c on c.class_id=t.class_id and c.task_id=t.id and c.student_id=selected_student and c.period=today where t.class_id=room and t.term_id=term and t.kind='routine' and t.cadence='daily' and t.student_complete and not t.archived and selected_student=any(t.students) and extract(dow from today)::integer=any(t.weekdays) and pilot_private.is_school_day(term,today) and exists(select 1 from public.pilot_classes where id=room and 'checklists'=any(enabled_modules))),'[]'::jsonb));end $$;
create function public.set_pilot_display_custom_check(device_token text,task uuid,student uuid,is_completed boolean,task_version integer,check_version integer) returns integer language plpgsql security definer set search_path='' as $$
declare room uuid:=pilot_private.require_display(device_token);who uuid;device uuid;begin
 perform 1 from public.pilot_classes where id=room for update;perform pilot_private.require_display(device_token);
 select owner_id into who from public.pilot_classes where id=room;select id into device from public.pilot_display_devices where class_id=room and token_hash=encode(sha256(convert_to(device_token,'UTF8')),'hex');
 if is_completed is null or not exists(select 1 from public.pilot_custom_tasks where id=task and class_id=room and version=task_version and student_complete) then raise exception 'Task changed' using errcode='PT409';end if;
 return pilot_private.set_custom_check(room,task,student,pilot_private.reward_today(),case when is_completed then 'done' else 'missing' end,check_version,who,device);
end $$;
revoke all on function public.get_pilot_display_custom_tasks(text,uuid),public.set_pilot_display_custom_check(text,uuid,uuid,boolean,integer,integer) from public,anon,authenticated;
grant execute on function public.get_pilot_display_custom_tasks(text,uuid),public.set_pilot_display_custom_check(text,uuid,uuid,boolean,integer,integer) to anon,authenticated;
commit;
