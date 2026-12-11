-- Optional private teacher tools. No anonymous or display access.
begin;
alter table public.pilot_classes drop constraint pilot_known_modules;
alter table public.pilot_classes add constraint pilot_known_modules check(enabled_modules <@ array['base','contact','homework','routines','duty','passport','reading','rewards','levels','backpack','shop','collections','seating','notes']::text[] and array_position(enabled_modules,null) is null);
do $$declare source text;begin if to_regprocedure('pilot_private.feature_selection(text[])') is null then return;end if;source:=pg_get_functiondef('pilot_private.feature_selection(text[])'::regprocedure);if position('''backpack'',''shop''' in source)=0 then raise exception 'Unexpected feature validation';end if;execute replace(source,'''backpack'',''shop''','''backpack'',''shop'',''collections'',''seating'',''notes''');end $$;
create table public.pilot_teacher_tools(
 id uuid primary key,class_id uuid not null references public.pilot_classes(id) on delete cascade,term_id uuid,
 kind text not null check(kind in ('collections','seating','notes')),title text not null check(char_length(btrim(title)) between 1 and 80),
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=100000),
 archived boolean not null default false,version integer not null check(version>0),updated_at timestamptz not null default now(),
 foreign key(class_id,term_id) references public.pilot_terms(class_id,id) on delete cascade
);
create index pilot_teacher_tools_kind on public.pilot_teacher_tools(class_id,kind,term_id,updated_at desc);
alter table public.pilot_teacher_tools enable row level security;revoke all on public.pilot_teacher_tools from public,anon,authenticated;grant select on public.pilot_teacher_tools to authenticated;
create policy teacher_tools_owner on public.pilot_teacher_tools for select to authenticated using(exists(select 1 from public.pilot_classes c where c.id=class_id));
create function public.save_pilot_teacher_tool(target_class uuid,target_record uuid,target_term uuid,tool_kind text,tool_title text,tool_payload jsonb,stop_using boolean,expected_version integer) returns integer language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.require_teacher();prior public.pilot_teacher_tools%rowtype;student text;ids text[]:=array[]::text[];g jsonb;v jsonb;key text;revision integer;
begin
 perform 1 from public.pilot_classes where id=target_class and owner_id=who and deleted_at is null and tool_kind=any(enabled_modules) for update;
 if not found then raise exception 'Teacher tool access denied' using errcode='42501';end if;
 if target_record is null or tool_kind is null or tool_kind not in ('collections','seating','notes') or tool_title is null or char_length(btrim(tool_title)) not between 1 and 80 or expected_version is null or expected_version<0 or stop_using is null or tool_payload is null or jsonb_typeof(tool_payload)<>'object' or octet_length(tool_payload::text)>100000 then raise exception 'Invalid teacher tool' using errcode='23514';end if;
 if target_term is not null and not exists(select 1 from public.pilot_terms where id=target_term and class_id=target_class and active) then raise exception 'Current term required' using errcode='42501';end if;
 if tool_kind='notes' then
  if (select count(*) from jsonb_object_keys(tool_payload))<>5 or not(tool_payload ?& array['student_id','day','next_day','text','state']) or jsonb_typeof(tool_payload->'text')<>'string' or char_length(btrim(tool_payload->>'text')) not between 1 and 5000 or coalesce(tool_payload->>'state','') not in ('open','done') or coalesce(tool_payload->>'day','')!~'^\d{4}-\d{2}-\d{2}$' then raise exception 'Invalid private note' using errcode='23514';end if;
  perform (tool_payload->>'day')::date;if tool_payload->>'next_day' is not null then perform (tool_payload->>'next_day')::date;end if;
  if tool_payload->>'student_id' is not null then ids:=array[tool_payload->>'student_id'];end if;
 elsif tool_kind='collections' then
  if (select count(*) from jsonb_object_keys(tool_payload))<>5 or not(tool_payload ?& array['category','due_day','amount','students','received']) or coalesce(tool_payload->>'category','') not in ('receipt','signature','item','payment') or jsonb_typeof(tool_payload->'students')<>'array' or jsonb_typeof(tool_payload->'received')<>'array' or jsonb_array_length(tool_payload->'students')>35 or jsonb_array_length(tool_payload->'received')>35 then raise exception 'Invalid collection' using errcode='23514';end if;
  if tool_payload->>'due_day' is not null then perform (tool_payload->>'due_day')::date;end if;
  if tool_payload->>'amount' is not null and (jsonb_typeof(tool_payload->'amount')<>'number' or (tool_payload->>'amount')::numeric not between 0 and 999999 or round((tool_payload->>'amount')::numeric,2)<>(tool_payload->>'amount')::numeric) then raise exception 'Invalid amount' using errcode='23514';end if;
  select array_agg(value) into ids from jsonb_array_elements_text(tool_payload->'students');
  if coalesce(cardinality(ids),0) is distinct from (select count(distinct value)::integer from jsonb_array_elements_text(tool_payload->'students')) then raise exception 'Duplicate students' using errcode='23514';end if;
  if jsonb_array_length(tool_payload->'received')<>(select count(distinct value) from jsonb_array_elements_text(tool_payload->'received')) then raise exception 'Duplicate receipts' using errcode='23514';end if;
  for student in select value from jsonb_array_elements_text(tool_payload->'received') loop if not(student=any(coalesce(ids,array[]::text[]))) then raise exception 'Received student not assigned' using errcode='23514';end if;end loop;
 else
  if (select count(*) from jsonb_object_keys(tool_payload))<>4 or not(tool_payload ?& array['rows','columns','seats','groups']) or jsonb_typeof(tool_payload->'rows')<>'number' or jsonb_typeof(tool_payload->'columns')<>'number' or (tool_payload->>'rows')::numeric not between 1 and 10 or (tool_payload->>'columns')::numeric not between 1 and 10 or (tool_payload->>'rows')::numeric<>trunc((tool_payload->>'rows')::numeric) or (tool_payload->>'columns')::numeric<>trunc((tool_payload->>'columns')::numeric) or jsonb_typeof(tool_payload->'seats')<>'array' or jsonb_typeof(tool_payload->'groups')<>'array' or jsonb_array_length(tool_payload->'seats')<>(tool_payload->>'rows')::integer*(tool_payload->>'columns')::integer or jsonb_array_length(tool_payload->'groups')>35 then raise exception 'Invalid seating layout' using errcode='23514';end if;
  select array_agg(value) into ids from jsonb_array_elements_text(tool_payload->'seats') where value is not null;
  if coalesce(cardinality(ids),0) is distinct from (select count(distinct value)::integer from jsonb_array_elements_text(tool_payload->'seats') where value is not null) then raise exception 'Student occupies multiple seats' using errcode='23514';end if;
  for g in select value from jsonb_array_elements(tool_payload->'groups') loop
   if jsonb_typeof(g)<>'object' or not(g ?& array['id','name','students']) or (select count(*) from jsonb_object_keys(g))<>3 or jsonb_typeof(g->'name')<>'string' or coalesce(char_length(btrim(g->>'name')),0) not between 1 and 40 or jsonb_typeof(g->'id')<>'string' or jsonb_typeof(g->'students')<>'array' or jsonb_array_length(g->'students')>35 then raise exception 'Invalid group' using errcode='23514';end if;
   perform (g->>'id')::uuid; if (select count(*) from jsonb_array_elements(tool_payload->'groups') t where t->>'id'=g->>'id')<>1 or jsonb_array_length(g->'students')<>(select count(distinct value) from jsonb_array_elements_text(g->'students')) then raise exception 'Duplicate group or membership' using errcode='23514';end if;
   for student in select value from jsonb_array_elements_text(g->'students') loop ids:=array_append(ids,student);end loop;
  end loop;
 end if;
 foreach student in array coalesce(ids,array[]::text[]) loop if student is null or not exists(select 1 from public.pilot_students where id=student::uuid and class_id=target_class) then raise exception 'Student belongs to another class' using errcode='42501';end if;end loop;
 select * into prior from public.pilot_teacher_tools where id=target_record for update;
 if found then
  if prior.class_id<>target_class or prior.kind<>tool_kind or prior.term_id is distinct from target_term then raise exception 'Teacher tool scope mismatch' using errcode='42501';end if;
  if prior.title=btrim(tool_title) and prior.payload=tool_payload and prior.archived=stop_using then return prior.version;end if;
  if prior.version<>expected_version then raise exception 'Teacher tool changed' using errcode='PT409';end if;
 else
  if expected_version<>0 or stop_using or (select count(*) from public.pilot_teacher_tools where class_id=target_class and kind=tool_kind)>999 then raise exception 'Invalid new tool record' using errcode='23514';end if;
 end if;
 revision:=coalesce(prior.version,0)+1;
 insert into public.pilot_teacher_tools(id,class_id,term_id,kind,title,payload,archived,version) values(target_record,target_class,target_term,tool_kind,btrim(tool_title),tool_payload,stop_using,revision)
 on conflict(id) do update set title=excluded.title,payload=excluded.payload,archived=excluded.archived,version=excluded.version,updated_at=now();return revision;
end $$;
revoke all on function public.save_pilot_teacher_tool(uuid,uuid,uuid,text,text,jsonb,boolean,integer) from public,anon,authenticated;
grant execute on function public.save_pilot_teacher_tool(uuid,uuid,uuid,text,text,jsonb,boolean,integer) to authenticated;
do $$declare fn text;definition text;begin foreach fn in array array['public.export_pilot_class(uuid)','pilot_private.backup_class_export(uuid)'] loop definition:=pg_get_functiondef(fn::regprocedure);if position('''pilot_gradebooks'',''pilot_students''' in definition)=0 then raise exception 'Unexpected export';end if;definition:=replace(definition,'''pilot_gradebooks'',''pilot_students''','''pilot_teacher_tools'',''pilot_gradebooks'',''pilot_students''');definition:=regexp_replace(definition,$n$''schema_revision'',\s*[0-9]+$n$,$n$''schema_revision'',69$n$);execute definition;end loop;end $$;
commit;
