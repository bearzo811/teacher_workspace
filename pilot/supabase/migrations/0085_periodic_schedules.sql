-- Periodic settings are real data shared by old sources and newly created checks.
begin;
-- Shared triggers cannot reference a field absent on another source table, even behind an AND.
do $$declare s text;begin s:=pg_get_functiondef('pilot_private.guard_registered_source()'::regprocedure);s:=replace(s,'extract(dow from new.day)','extract(dow from (to_jsonb(new)->>''day'')::date)');execute s;end $$;
create temporary table periodic_accounting_guard on commit drop as select (select md5(coalesce(string_agg(to_jsonb(b)::text,',' order by class_id,student_id),'')) from public.pilot_reward_balances b) balances,(select count(*) from public.pilot_reward_ledger) entries;
alter table public.pilot_custom_tasks add column periodic_schedule jsonb;
create function pilot_private.periodic_periods(t public.pilot_custom_tasks) returns table(period date,due date,label text) language plpgsql stable security definer set search_path='' as $$
declare p public.pilot_terms%rowtype;s jsonb:=t.periodic_schedule;begin
 select * into p from public.pilot_terms where id=t.term_id and class_id=t.class_id;
 if t.kind<>'check' or s is null then return;end if;
 if t.cadence='weekly' then return query select (date_trunc('week',p.start_date::timestamp)::date+(w-1)*7),greatest(p.start_date,date_trunc('week',p.start_date::timestamp)::date+(w-1)*7+(s->>'due_weekday')::integer-1),'W'||w from generate_series((s->>'first_week')::integer,(s->>'last_week')::integer)w;
 elsif t.cadence='monthly' then return query select m::date,(m+make_interval(days=>least((s->>'due_day')::integer,extract(day from m+interval '1 month - 1 day')::integer)-1))::date,to_char(m,'YYYY年FMMM月') from generate_series((s->>'first_month')::timestamp,(s->>'last_month')::timestamp,interval '1 month')m where not coalesce(s->'excluded_months','[]'::jsonb)?m::date::text;end if;
end $$;
revoke all on function pilot_private.periodic_periods(public.pilot_custom_tasks) from public,anon,authenticated;
create function pilot_private.periodic_default(t public.pilot_custom_tasks) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare p public.pilot_terms%rowtype;plan public.pilot_passports%rowtype;first_month date;last_month date;excluded jsonb;begin
 if t.kind<>'check' or t.cadence not in ('weekly','monthly') then return null;end if;
 select * into p from public.pilot_terms where id=t.term_id;
 if t.cadence='weekly' then
 select * into plan from public.pilot_passports where t.source_type='passport' and id=t.source_key::uuid;
 return jsonb_build_object('first_week',coalesce(plan.first_week,1),'last_week',coalesce(plan.last_week,least(25,1+(p.end_date-date_trunc('week',p.start_date::timestamp)::date)/7)),'due_weekday',7);
 end if;
 select min(m::date),max(m::date) into first_month,last_month from generate_series(date_trunc('month',p.start_date::timestamp),date_trunc('month',p.end_date::timestamp),interval '1 month')m where t.source_type is distinct from 'reading' or extract(month from m) not in (7,8) or exists(select 1 from public.pilot_custom_checks c where c.task_id=t.id and c.period=m::date);
 first_month:=coalesce(first_month,date_trunc('month',p.start_date::timestamp)::date);last_month:=coalesce(last_month,first_month);
 select coalesce(jsonb_agg(m::date::text),'[]') into excluded from generate_series(first_month::timestamp,last_month::timestamp,interval '1 month')m where t.source_type='reading' and extract(month from m) in (7,8) and not exists(select 1 from public.pilot_custom_checks c where c.task_id=t.id and c.period=m::date);
 return jsonb_build_object('first_month',first_month,'last_month',last_month,'due_day',31,'excluded_months',excluded);
end $$;
revoke all on function pilot_private.periodic_default(public.pilot_custom_tasks) from public,anon,authenticated;
update public.pilot_custom_tasks t set periodic_schedule=pilot_private.periodic_default(t) where kind='check' and cadence in ('weekly','monthly');
-- Future legacy imports get the same settings, without replaying their completion records.
create function pilot_private.initialize_periodic_schedule() returns trigger language plpgsql security definer set search_path='' as $$begin if new.kind='check' and new.periodic_schedule is null then new.periodic_schedule:=pilot_private.periodic_default(new);end if;return new;end $$;
revoke all on function pilot_private.initialize_periodic_schedule() from public,anon,authenticated;
create trigger initialize_periodic_schedule before insert on public.pilot_custom_tasks for each row execute function pilot_private.initialize_periodic_schedule();
create function public.save_pilot_periodic_task(room uuid,task uuid,term uuid,definition jsonb,schedule jsonb,expected_version integer) returns integer language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.require_teacher();prior public.pilot_custom_tasks%rowtype;v public.pilot_custom_tasks%rowtype;p public.pilot_terms%rowtype;result integer;begin
 perform 1 from public.pilot_classes where id=room and owner_id=who and deleted_at is null and 'periodic_checks'=any(enabled_modules) for update;if not found then raise exception 'Class access denied' using errcode='42501';end if;
 select * into p from public.pilot_terms where id=term and class_id=room and active;if not found then raise exception 'Current term required' using errcode='42501';end if;
 if definition->>'kind'<>'check' or definition->>'cadence' not in ('weekly','monthly') or expected_version is null or expected_version<0 or schedule is null or jsonb_typeof(schedule)<>'object' then raise exception 'Invalid periodic schedule' using errcode='23514';end if;
 select * into prior from public.pilot_custom_tasks where id=task for update;if prior.id is not null and (prior.class_id<>room or prior.term_id<>term or prior.kind<>'check') then raise exception 'Task access denied' using errcode='42501';end if;
 if prior.id is not null and prior.version<>expected_version then raise exception 'Task changed' using errcode='PT409';end if;
 if definition->>'cadence'='weekly' then
 if (select count(*) from jsonb_object_keys(schedule))<>3 or not(schedule ?& array['first_week','last_week','due_weekday']) or exists(select 1 from jsonb_each(schedule)x where jsonb_typeof(x.value)<>'number' or x.value::numeric<>trunc(x.value::numeric)) or (schedule->>'first_week')::integer not between 1 and 25 or (schedule->>'last_week')::integer not between (schedule->>'first_week')::integer and 25 or (schedule->>'due_weekday')::integer not between 1 and 7 then raise exception 'Invalid weekly range' using errcode='23514';end if;
 else
 if (select count(*) from jsonb_object_keys(schedule))<>4 or not(schedule ?& array['first_month','last_month','due_day','excluded_months']) or jsonb_typeof(schedule->'due_day')<>'number' or (schedule->>'due_day')::numeric<>trunc((schedule->>'due_day')::numeric) or (schedule->>'due_day')::integer not between 1 and 31 or jsonb_typeof(schedule->'excluded_months')<>'array' or jsonb_array_length(schedule->'excluded_months')>13 or (schedule->>'first_month')!~'^\d{4}-\d{2}-01$' or (schedule->>'last_month')!~'^\d{4}-\d{2}-01$' or (schedule->>'first_month')::date<date_trunc('month',p.start_date)::date or (schedule->>'last_month')::date>date_trunc('month',p.end_date)::date or (schedule->>'first_month')::date>(schedule->>'last_month')::date or exists(select 1 from jsonb_array_elements_text(schedule->'excluded_months') x where x!~'^\d{4}-\d{2}-01$' or x::date not between (schedule->>'first_month')::date and (schedule->>'last_month')::date) then raise exception 'Invalid monthly range' using errcode='23514';end if;
 end if;
 v:=prior;v.class_id:=room;v.term_id:=term;v.kind:='check';v.cadence:=definition->>'cadence';v.periodic_schedule:=schedule;
 if not exists(select 1 from pilot_private.periodic_periods(v)) then raise exception 'Empty periodic range' using errcode='23514';end if;
 if exists(select 1 from public.pilot_custom_checks c where c.task_id=task and not exists(select 1 from pilot_private.periodic_periods(v)x where x.period=c.period)) then raise exception 'Range contains existing records' using errcode='23514';end if;
 if prior.source_type is not null then
 result:=public.save_pilot_registered_task(room,task,definition,expected_version,false);
 else result:=public.save_pilot_custom_task(room,task,term,definition,expected_version);end if;
 if prior.periodic_schedule is distinct from schedule then update public.pilot_custom_tasks set periodic_schedule=schedule,version=case when version=result and result=expected_version then version+1 else version end,updated_at=now() where id=task returning version into result;end if;
 if prior.source_type='passport' then update public.pilot_passports set first_week=(schedule->>'first_week')::integer,last_week=(schedule->>'last_week')::integer where id=prior.source_key::uuid and class_id=room;end if;
 return result;
end $$;
revoke all on function public.save_pilot_periodic_task(uuid,uuid,uuid,jsonb,jsonb,integer) from public,anon,authenticated;grant execute on function public.save_pilot_periodic_task(uuid,uuid,uuid,jsonb,jsonb,integer) to authenticated;
-- A settings-only update must not accidentally compare the new metadata as a task definition key.
do $$declare s text;begin s:=pg_get_functiondef('public.save_pilot_custom_task(uuid,uuid,uuid,jsonb,integer)'::regprocedure);s:=replace(s,'''source_reward_override'']','''source_reward_override'',''periodic_schedule'']');execute s;end $$;
-- Older setup clients cannot leave a changed cadence with mismatched range metadata.
create function pilot_private.reset_periodic_cadence() returns trigger language plpgsql security definer set search_path='' as $$begin if new.cadence is distinct from old.cadence then new.periodic_schedule:=pilot_private.periodic_default(new);end if;return new;end $$;
revoke all on function pilot_private.reset_periodic_cadence() from public,anon,authenticated;
create trigger reset_periodic_cadence before update of cadence on public.pilot_custom_tasks for each row execute function pilot_private.reset_periodic_cadence();
-- Enforce configured ranges on both modern and legacy completion commands; undo remains possible.
create function pilot_private.guard_periodic_check() returns trigger language plpgsql security definer set search_path='' as $$declare t public.pilot_custom_tasks%rowtype;p date;begin
 if TG_TABLE_NAME='pilot_custom_checks' then if new.status<>'done' then return new;end if;select * into t from public.pilot_custom_tasks where id=new.task_id;p:=new.period;
 elsif TG_TABLE_NAME='pilot_passport_checks' then if not new.completed then return new;end if;select * into t from public.pilot_custom_tasks where class_id=new.class_id and source_type='passport' and source_key=new.passport_id::text;select date_trunc('week',start_date)::date+(new.week-1)*7 into p from public.pilot_terms where id=t.term_id;
 else if new.status<>'completed' then return new;end if;select * into t from public.pilot_custom_tasks where class_id=new.class_id and term_id=new.term_id and source_type='reading' and source_key=new.kind;p:=new.month;end if;
 if t.periodic_schedule is not null and not exists(select 1 from pilot_private.periodic_periods(t)x where x.period=p) then raise exception 'Period outside configured range' using errcode='23514';end if;return new;
end $$;
revoke all on function pilot_private.guard_periodic_check() from public,anon,authenticated;
create trigger periodic_check_guard before insert or update on public.pilot_custom_checks for each row execute function pilot_private.guard_periodic_check();
create trigger periodic_passport_guard before insert or update on public.pilot_passport_checks for each row execute function pilot_private.guard_periodic_check();
create trigger periodic_reading_guard before insert or update on public.pilot_reading_checks for each row execute function pilot_private.guard_periodic_check();
-- Native reading may now be scheduled in any school month; previous summer exclusions live in its settings.
do $$declare key text;begin select conname into key from pg_constraint where conrelid='public.pilot_reading_checks'::regclass and contype='c' and pg_get_constraintdef(oid) like '%EXTRACT(month FROM month)%';if key is not null then execute format('alter table public.pilot_reading_checks drop constraint %I',key);end if;end $$;
alter table public.pilot_reading_checks add constraint pilot_reading_month_calendar check(extract(day from month)=1 and month between date '2000-01-01' and date '2100-12-01');
-- One deadline lookup for eligibility and the existing private overdue worker.
create function pilot_private.periodic_due(room uuid,term uuid,source text,key text,p date) returns date language sql stable security definer set search_path='' as $$select x.due from public.pilot_custom_tasks t cross join lateral pilot_private.periodic_periods(t)x where t.class_id=room and t.term_id=term and t.source_type=source and t.source_key=key and not t.archived and x.period=p$$;
revoke all on function pilot_private.periodic_due(uuid,uuid,text,text,date) from public,anon,authenticated;
alter function pilot_private.shop_eligibility(uuid,uuid) rename to shop_eligibility_before_85;
revoke all on function pilot_private.shop_eligibility_before_85(uuid,uuid) from public,anon,authenticated;
create function pilot_private.shop_eligibility(target_class uuid,target_student uuid) returns jsonb language plpgsql security definer set search_path='' as $$declare data jsonb;term uuid;day date:=pilot_private.shop_today();p integer;r integer;enforce boolean;begin
 data:=pilot_private.shop_eligibility_before_85(target_class,target_student);select id into term from public.pilot_terms where class_id=target_class and active;
 select count(*) filter(where t.source_type='passport')::integer,count(*) filter(where t.source_type='reading')::integer into p,r from public.pilot_custom_tasks t cross join lateral pilot_private.periodic_periods(t)x join public.pilot_classes c on c.id=t.class_id where t.class_id=target_class and t.term_id=term and not t.archived and ((t.source_type='passport' and 'passport'=any(c.enabled_modules)) or (t.source_type='reading' and 'reading'=any(c.enabled_modules) and t.source_key=any(c.reading_kinds))) and x.due<day and not exists(select 1 from public.pilot_custom_checks h where h.task_id=t.id and h.student_id=target_student and h.period=x.period and h.status='done');
 select coalesce(enforce_shop,true) into enforce from public.pilot_learning_policy where class_id=target_class;
 return data||jsonb_build_object('passports',p,'reading',r,'learning_clear',case when enforce is false then true else (data->>'term_ready')::boolean and (data->>'homework')::integer=0 and p=0 and r=0 end);
end $$;
revoke all on function pilot_private.shop_eligibility(uuid,uuid) from public,anon,authenticated;
do $$declare s text;begin
 s:=pg_get_functiondef('pilot_private.settle_passport_overdue_class(uuid)'::regprocedure);
 if position('generate_series(p.first_week,least(p.last_week,current_week-1))' in s)=0 then raise exception 'Unexpected overdue worker';end if;
 s:=replace(s,'generate_series(p.first_week,least(p.last_week,current_week-1))','generate_series(p.first_week,p.last_week)');
 s:=replace(s,'where s.class_id=target_class and s.deleted_at is null','where s.class_id=target_class and s.deleted_at is null and pilot_private.periodic_due(target_class,term.id,''passport'',p.id::text,date_trunc(''week'',term.start_date)::date+(w.week-1)*7)<penalty_day');execute s;
end $$;
-- Sorting keys use the configured range instead of hard-coded summer exclusions.
do $$declare s text;begin s:=pg_get_functiondef('public.save_pilot_debt_preference(uuid,uuid,uuid,text[],boolean,integer)'::regprocedure);s:=replace(s,'or extract(month from split_part(key,'':'',2)::date) in (7,8)','or pilot_private.periodic_due(target_class,target_term,''reading'',split_part(key,'':'',1),split_part(key,'':'',2)::date) is null');execute s;end $$;
-- No new device writes: the existing periodic read now uses the configured columns.
create or replace function public.get_pilot_display_periodic_task(device_token text,task uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare room uuid:=pilot_private.require_display(device_token);t public.pilot_custom_tasks%rowtype;term public.pilot_terms%rowtype;periods jsonb;columns jsonb;begin
 select * into t from public.pilot_custom_tasks where id=task and class_id=room and kind='check' and not archived;
 if not found or not exists(select 1 from public.pilot_classes where id=room and 'periodic_checks'=any(enabled_modules)) then raise exception 'Periodic task access denied' using errcode='42501';end if;
 select * into term from public.pilot_terms where id=t.term_id and class_id=room and active;if not found then raise exception 'Current term required' using errcode='42501';end if;
 if t.periodic_schedule is not null then select jsonb_agg(period order by period),jsonb_agg(jsonb_build_object('period',period,'due',due,'label',label) order by period) into periods,columns from pilot_private.periodic_periods(t);
 else select jsonb_agg(period order by period) into periods from (select distinct pilot_private.custom_period(t,d::date) period from generate_series(term.start_date::timestamp,term.end_date::timestamp,interval '1 day')d)x;end if;
 return jsonb_build_object('id',t.id,'cadence',t.cadence,'periods',coalesce(periods,'[]'),'columns',coalesce(columns,'[]'),'students',to_jsonb(t.students),'checks',coalesce((select jsonb_agg(jsonb_build_object('student_id',c.student_id,'period',c.period,'completed',c.status='done')) from public.pilot_custom_checks c join public.pilot_students s on s.id=c.student_id and s.class_id=c.class_id and s.deleted_at is null where c.task_id=t.id and c.class_id=room),'[]'::jsonb));
end $$;
alter function public.get_pilot_display_learning(text,uuid) rename to display_learning_before_85;
alter function public.display_learning_before_85(text,uuid) set schema pilot_private;
revoke all on function pilot_private.display_learning_before_85(text,uuid) from public,anon,authenticated;
create function public.get_pilot_display_learning(device_token text,selected_student uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$declare room uuid:=pilot_private.require_display(device_token);data jsonb;items jsonb;begin
 data:=pilot_private.display_learning_before_85(device_token,selected_student);
 select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'name',t.name,'cadence',t.cadence,'source_type',t.source_type,'source_key',t.source_key,'periodic_schedule',t.periodic_schedule) order by t.name,t.id),'[]') into items from public.pilot_custom_tasks t join public.pilot_terms p on p.id=t.term_id and p.active and p.class_id=t.class_id where t.class_id=room and t.kind='check' and not t.archived and exists(select 1 from public.pilot_classes c where c.id=room and 'periodic_checks'=any(c.enabled_modules));
 return data||jsonb_build_object('periodic_tasks',items);
end $$;
revoke all on function public.get_pilot_display_learning(text,uuid) from public,anon,authenticated;grant execute on function public.get_pilot_display_learning(text,uuid) to anon,authenticated;
-- Carry periodic settings forward with term setup; never copy completion or award records.
create function pilot_private.copy_periodic_schedule(old public.pilot_custom_tasks,target uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$declare source public.pilot_terms%rowtype;t public.pilot_terms%rowtype;s jsonb:=old.periodic_schedule;offset_months integer;first_day date;last_day date;omitted jsonb;begin
 if s is null then return null;end if;select * into source from public.pilot_terms where id=old.term_id;select * into t from public.pilot_terms where id=target;
 if old.cadence='weekly' then return jsonb_build_object('first_week',least((s->>'first_week')::integer,least(25,1+(t.end_date-date_trunc('week',t.start_date)::date)/7)),'last_week',least((s->>'last_week')::integer,least(25,1+(t.end_date-date_trunc('week',t.start_date)::date)/7)),'due_weekday',(s->>'due_weekday')::integer);end if;
 offset_months:=(extract(year from t.start_date)::integer-extract(year from source.start_date)::integer)*12+extract(month from t.start_date)::integer-extract(month from source.start_date)::integer;
 first_day:=least(date_trunc('month',t.end_date)::date,greatest(date_trunc('month',t.start_date)::date,((s->>'first_month')::date+make_interval(months=>offset_months))::date));last_day:=least(date_trunc('month',t.end_date)::date,((s->>'last_month')::date+make_interval(months=>offset_months))::date);
 select coalesce(jsonb_agg(d),'[]') into omitted from (select (value::date+make_interval(months=>offset_months))::date::text d from jsonb_array_elements_text(s->'excluded_months')) x where d::date between first_day and last_day;
 return jsonb_build_object('first_month',first_day,'last_month',last_day,'due_day',(s->>'due_day')::integer,'excluded_months',omitted);
end $$;
revoke all on function pilot_private.copy_periodic_schedule(public.pilot_custom_tasks,uuid) from public,anon,authenticated;
do $$declare s text;begin
 s:=pg_get_functiondef('public.copy_pilot_term_setup(uuid,uuid,uuid,text[])'::regprocedure);
 s:=replace(s,'parent_required,student_complete,coins,students,version)', 'parent_required,student_complete,coins,students,version,periodic_schedule)');
 s:=replace(s,'and s.id=any(old.students)),1 from public.pilot_custom_tasks old', 'and s.id=any(old.students)),1,pilot_private.copy_periodic_schedule(old,target) from public.pilot_custom_tasks old');
 execute s;
end $$;

do $$declare fn text;s text;begin foreach fn in array array['public.export_pilot_class(uuid)','pilot_private.backup_class_export(uuid)'] loop s:=pg_get_functiondef(fn::regprocedure);s:=regexp_replace(s,$n$''schema_revision'',\s*[0-9]+$n$,$n$''schema_revision'',85$n$);execute s;end loop;end $$;
do $$begin if exists(select 1 from periodic_accounting_guard where balances is distinct from (select md5(coalesce(string_agg(to_jsonb(b)::text,',' order by class_id,student_id),'')) from public.pilot_reward_balances b) or entries<>(select count(*) from public.pilot_reward_ledger)) then raise exception 'Periodic conversion changed accounting';end if;end $$;
notify pgrst,'reload schema';
commit;
