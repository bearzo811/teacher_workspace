-- Register source definitions and checks without replaying their reward transactions.
begin;
alter table public.pilot_custom_tasks add column source_type text check(source_type in ('routine','passport','reading','return')),
 add column source_key text, add column source_reward_override boolean not null default false,
 add constraint pilot_task_source_pair check((source_type is null)=(source_key is null));
alter table public.pilot_custom_checks add column source_completed_at timestamptz;
create unique index pilot_task_source_identity on public.pilot_custom_tasks(class_id,term_id,source_type,source_key) where source_type is not null;
create unique index pilot_return_task_identity on public.pilot_custom_tasks(class_id,source_key) where source_type='return';
create temporary table pilot_import_reward_guard on commit drop as select
 (select md5(coalesce(string_agg(to_jsonb(b)::text,',' order by class_id,student_id),'')) from public.pilot_reward_balances b) balances,
 (select count(*) from public.pilot_reward_ledger) entries;
create function pilot_private.register_task_sources(room uuid) returns void language plpgsql security definer set search_path='' as $$
declare p record; members uuid[]; target_term uuid;
begin
 perform 1 from public.pilot_classes where id=room for update;
 select coalesce(array_agg(id order by seat),array[]::uuid[]) into members from public.pilot_students where class_id=room and deleted_at is null;
 -- Import every term, including history. Existing source identity is never renamed or duplicated.
 for p in select t.id term_id,v.key,v.name from public.pilot_terms t cross join (values
 ('morning_cleaning','上午打掃'),('contact_book_copied','抄聯絡簿'),('lunch_brushing','午餐刷牙'),('noon_cleaning','中午打掃'))v(key,name)
 where t.class_id=room and (exists(select 1 from public.pilot_classes c where c.id=room and 'routines'=any(c.enabled_modules)) or exists(select 1 from public.pilot_routine_checks c where c.term_id=t.id)) loop
 insert into public.pilot_custom_tasks(id,class_id,term_id,name,kind,cadence,students,version,source_type,source_key)
 values(gen_random_uuid(),room,p.term_id,p.name,'routine','daily',members,1,'routine',p.key) on conflict do nothing;
 end loop;
 for p in select * from public.pilot_passports where class_id=room loop
 insert into public.pilot_custom_tasks(id,class_id,term_id,name,kind,cadence,students,archived,version,source_type,source_key)
 values(gen_random_uuid(),room,p.term_id,p.name,'check','weekly',members,p.archived,1,'passport',p.id::text) on conflict do nothing;
 end loop;
 for p in select t.id term_id,k.key,k.name,not(k.key=any(c.reading_kinds)) archived from public.pilot_terms t join public.pilot_classes c on c.id=t.class_id cross join (values('newspaper','讀報'),('reflection','閱讀心得'))k(key,name)
 where t.class_id=room and (('reading'=any(c.enabled_modules) and k.key=any(c.reading_kinds)) or exists(select 1 from public.pilot_reading_checks r where r.term_id=t.id and r.kind=k.key)) loop
 insert into public.pilot_custom_tasks(id,class_id,term_id,name,kind,cadence,students,archived,version,source_type,source_key)
 values(gen_random_uuid(),room,p.term_id,p.name,'check','monthly',members,p.archived,1,'reading',p.key) on conflict do nothing;
 end loop;
 -- A return day may precede opening day; associate with the nearest following term without changing its weeks.
 for p in select r.day,r.enabled,v.key,v.name from public.pilot_return_days r cross join(values('morning_cleaning','上午打掃'),('summer_homework_submitted','交暑假作業'))v(key,name) where r.class_id=room loop
 select id into target_term from public.pilot_terms where class_id=room order by case when p.day between start_date and end_date then 0 when start_date>p.day then 1 else 2 end,abs(start_date-p.day),id limit 1;
 if target_term is not null then
 insert into public.pilot_custom_tasks(id,class_id,term_id,name,kind,cadence,once_day,students,archived,version,source_type,source_key)
 values(gen_random_uuid(),room,target_term,p.name,'routine','once',p.day,members,not p.enabled,1,'return',p.day::text||':'||p.key) on conflict do nothing;
 end if;end loop;
 update public.pilot_custom_tasks set students=members,version=version+1,updated_at=now() where class_id=room and source_type is not null and students is distinct from members;
 update public.pilot_custom_tasks t set name=plan.name,archived=plan.archived,version=t.version+1,updated_at=now() from public.pilot_passports plan where t.class_id=room and t.source_type='passport' and t.source_key=plan.id::text and (t.name,t.archived) is distinct from (plan.name,plan.archived);
 update public.pilot_custom_tasks t set archived=not(t.source_key=any(c.reading_kinds)),version=t.version+1,updated_at=now() from public.pilot_classes c where t.class_id=room and c.id=room and t.source_type='reading' and t.archived is distinct from not(t.source_key=any(c.reading_kinds));

 -- A mirrored check has no separate reward balance: source effects remain authoritative.
 insert into public.pilot_custom_checks(class_id,task_id,student_id,period,status,version,updated_at,source_completed_at)
 select room,t.id,r.student_id,r.day,case when r.completed then 'done' else 'missing' end,1,r.updated_at,r.completed_at from public.pilot_routine_checks r join public.pilot_custom_tasks t on t.class_id=r.class_id and t.term_id=r.term_id and t.source_type='routine' and t.source_key=r.task_key where r.class_id=room
 union all select room,t.id,r.student_id,(date_trunc('week',term.start_date)+(r.week-1)*interval '7 days')::date,case when r.completed then 'done' else 'missing' end,1,r.updated_at,r.completed_at from public.pilot_passport_checks r join public.pilot_passports plan on plan.id=r.passport_id join public.pilot_terms term on term.id=plan.term_id join public.pilot_custom_tasks t on t.class_id=r.class_id and t.source_type='passport' and t.source_key=r.passport_id::text where r.class_id=room
 union all select room,t.id,r.student_id,r.month,case when r.status='completed' then 'done' else 'missing' end,1,r.updated_at,r.completed_at from public.pilot_reading_checks r join public.pilot_custom_tasks t on t.class_id=r.class_id and t.term_id=r.term_id and t.source_type='reading' and t.source_key=r.kind where r.class_id=room
 union all select room,t.id,r.student_id,r.day,case when r.completed then 'done' else 'missing' end,1,r.updated_at,r.completed_at from public.pilot_return_checks r join public.pilot_custom_tasks t on t.class_id=r.class_id and t.source_type='return' and t.source_key=r.day::text||':'||r.task_key where r.class_id=room
 on conflict(task_id,student_id,period) do update set status=excluded.status,version=pilot_custom_checks.version+1,updated_at=excluded.updated_at,source_completed_at=excluded.source_completed_at where pilot_custom_checks.status is distinct from excluded.status;
end $$;
revoke all on function pilot_private.register_task_sources(uuid) from public,anon,authenticated;
do $$declare room uuid;begin for room in select id from public.pilot_classes loop perform pilot_private.register_task_sources(room);end loop;end $$;
do $$begin
 if exists(select 1 from public.pilot_return_checks r where not exists(select 1 from public.pilot_custom_tasks t join public.pilot_custom_checks c on c.task_id=t.id and c.student_id=r.student_id and c.period=r.day where t.class_id=r.class_id and t.source_type='return' and t.source_key=r.day::text||':'||r.task_key and c.status=case when r.completed then 'done' else 'missing' end)) then raise exception 'Unmapped return history: a term is required before registration';end if;
end $$;
-- Existing source endpoints and paired-device writes keep mirrors current, without a second award path.
create function pilot_private.mirror_task_sources() returns trigger language plpgsql security definer set search_path='' as $$
declare task uuid;period_day date;done boolean;source_term uuid;source_key_value text;source text;
begin
 if TG_TABLE_NAME='pilot_routine_checks' then source:='routine';source_key_value:=new.task_key;source_term:=new.term_id;period_day:=new.day;done:=new.completed;
 elsif TG_TABLE_NAME='pilot_return_checks' then source:='return';source_key_value:=new.day::text||':'||new.task_key;period_day:=new.day;done:=new.completed;
 elsif TG_TABLE_NAME='pilot_passport_checks' then source:='passport';source_key_value:=new.passport_id::text;select t.id,(date_trunc('week',t.start_date)+(new.week-1)*interval '7 days')::date into source_term,period_day from public.pilot_terms t join public.pilot_passports plan on plan.term_id=t.id where plan.id=new.passport_id;done:=new.completed;
 else source:='reading';source_key_value:=new.kind;source_term:=new.term_id;period_day:=new.month;done:=new.status='completed';end if;
 select id into task from public.pilot_custom_tasks where class_id=new.class_id and source_type=source and source_key=source_key_value and (source_term is null or term_id=source_term);
 if task is null then perform pilot_private.register_task_sources(new.class_id);return new;end if;
 insert into public.pilot_custom_checks(class_id,task_id,student_id,period,status,version,updated_at,source_completed_at) values(new.class_id,task,new.student_id,period_day,case when done then 'done' else 'missing' end,1,new.updated_at,new.completed_at)
 on conflict(task_id,student_id,period) do update set status=excluded.status,version=pilot_custom_checks.version+1,updated_at=excluded.updated_at,source_completed_at=excluded.source_completed_at where pilot_custom_checks.status is distinct from excluded.status;
 return new;
end $$;
revoke all on function pilot_private.mirror_task_sources() from public,anon,authenticated;
create trigger zz_task_source_routine after insert or update on public.pilot_routine_checks for each row execute function pilot_private.mirror_task_sources();
create trigger zz_task_source_passport after insert or update on public.pilot_passport_checks for each row execute function pilot_private.mirror_task_sources();
create trigger zz_task_source_reading after insert or update on public.pilot_reading_checks for each row execute function pilot_private.mirror_task_sources();
create trigger zz_task_source_return after insert or update on public.pilot_return_checks for each row execute function pilot_private.mirror_task_sources();
create function public.register_pilot_task_sources(room uuid) returns void language plpgsql security definer set search_path='' as $$declare who uuid:=pilot_private.require_teacher();begin
 perform 1 from public.pilot_classes where id=room and owner_id=who and deleted_at is null for update;if not found then raise exception 'Class access denied' using errcode='42501';end if;
 perform pilot_private.register_task_sources(room);
end $$;
revoke all on function public.register_pilot_task_sources(uuid) from public,anon,authenticated;grant execute on function public.register_pilot_task_sources(uuid) to authenticated;
-- Imported records must never enter the independent custom-task award engine.
do $$declare s text;begin
 s:=pg_get_functiondef('pilot_private.set_custom_check(uuid,uuid,uuid,date,text,integer,uuid,uuid)'::regprocedure);
 s:=replace(s,'if not found or not exists(select 1 from public.pilot_terms','if t.source_type is not null then raise exception ''Use source transaction'' using errcode=''42501'';end if; if not found or not exists(select 1 from public.pilot_terms');execute s;
 s:=pg_get_functiondef('public.save_pilot_custom_task(uuid,uuid,uuid,jsonb,integer)'::regprocedure);
 s:=replace(s,'select * into prior from public.pilot_custom_tasks where id=task for update;', 'select * into prior from public.pilot_custom_tasks where id=task for update; if prior.source_type is not null then raise exception ''Use source settings'' using errcode=''42501'';end if;');
 s:=replace(s,'where class_id=room and term_id=term)>=100','where class_id=room and term_id=term and source_type is null)>=100');
 s:=replace(s,$q$array['class_id','term_id','version','updated_at']$q$,$q$array['class_id','term_id','version','updated_at','source_type','source_key','source_reward_override']$q$);execute s;
 s:=pg_get_functiondef('public.get_pilot_display_learning(text,uuid)'::regprocedure);s:=replace(s,$q$t.kind='check' and not t.archived$q$,$q$t.kind='check' and t.source_type is null and not t.archived$q$);execute s;
end $$;
do $$declare fn text;s text;begin foreach fn in array array['public.export_pilot_class(uuid)','pilot_private.backup_class_export(uuid)'] loop s:=pg_get_functiondef(fn::regprocedure);s:=regexp_replace(s,$n$''schema_revision'',\s*[0-9]+$n$,$n$''schema_revision'',79$n$);execute s;end loop;end $$;
do $$begin if exists(select 1 from pilot_import_reward_guard where balances is distinct from (select md5(coalesce(string_agg(to_jsonb(b)::text,',' order by class_id,student_id),'')) from public.pilot_reward_balances b) or entries<>(select count(*) from public.pilot_reward_ledger)) then raise exception 'Import changed reward accounting';end if;end $$;
commit;
