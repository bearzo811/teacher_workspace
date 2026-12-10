-- Independent pilot: private teacher gradebooks, no device or reward access.
begin;
create table public.pilot_gradebooks(
 id uuid primary key default gen_random_uuid(),class_id uuid not null references public.pilot_classes(id) on delete cascade,
 term_id uuid not null, name text not null check(char_length(btrim(name)) between 1 and 40),
 document jsonb not null check(jsonb_typeof(document)='object' and octet_length(document::text)<=1000000),
 version integer not null default 1 check(version>0), archived boolean not null default false,
 updated_at timestamptz not null default now(),
 foreign key(class_id,term_id) references public.pilot_terms(class_id,id) on delete cascade
);
create unique index pilot_gradebook_subject on public.pilot_gradebooks(class_id,term_id,lower(btrim(name))) where not archived;
alter table public.pilot_gradebooks enable row level security;
revoke all on public.pilot_gradebooks from public,anon,authenticated;
grant select on public.pilot_gradebooks to authenticated;
create policy gradebook_owner on public.pilot_gradebooks for select to authenticated using(exists(select 1 from public.pilot_classes c where c.id=class_id));
create function pilot_private.validate_grade_document(room uuid,doc jsonb) returns void language plpgsql set search_path='' as $$
declare e jsonb;entry record;cell record;phase record;mark record;w jsonb;key text;total numeric;seen text[]:=array[]::text[];
begin
 if doc is null or jsonb_typeof(doc)<>'object' or octet_length(doc::text)>1000000 or (select count(*) from jsonb_object_keys(doc))<>4 or not(doc ?& array['exams','scores','marks','weights']) or jsonb_typeof(doc->'exams')<>'array' or jsonb_array_length(doc->'exams')>100 or jsonb_typeof(doc->'scores')<>'object' or jsonb_typeof(doc->'marks')<>'object' or jsonb_typeof(doc->'weights')<>'object' then raise exception 'Invalid grade document' using errcode='23514';end if;
 for e in select value from jsonb_array_elements(doc->'exams') loop
  if jsonb_typeof(e)<>'object' or (select count(*) from jsonb_object_keys(e))<>6 or not(e ?& array['id','name','range','phase','weight','archived']) or jsonb_typeof(e->'name')<>'string' or jsonb_typeof(e->'range')<>'string' or jsonb_typeof(e->'id')<>'string' or jsonb_typeof(e->'phase')<>'string' or e->>'id'!~'^[a-f0-9-]{36}$' or (e->>'id')=any(seen) or char_length(btrim(e->>'name')) not between 1 and 80 or char_length(e->>'range')>120 or e->>'phase' not in ('one','two') or jsonb_typeof(e->'archived')<>'boolean' or jsonb_typeof(e->'weight')<>'number' or (e->>'weight')::numeric not between 0.01 and 100 then raise exception 'Invalid exam' using errcode='23514';end if;
  -- Enforce UUID syntax and reject missing keys/null fields.
  perform (e->>'id')::uuid;
  if exists(select 1 from jsonb_each(e) where value='null'::jsonb) then raise exception 'Missing exam fields' using errcode='23514';end if;
  seen:=array_append(seen,e->>'id');
 end loop;
 for entry in select * from jsonb_each(doc->'scores') loop
  if not(entry.key=any(seen)) or jsonb_typeof(entry.value)<>'object' then raise exception 'Unknown exam' using errcode='23514';end if;
  for cell in select * from jsonb_each(entry.value) loop
   if not exists(select 1 from public.pilot_students where id=cell.key::uuid and class_id=room) or jsonb_typeof(cell.value)<>'number' or (cell.value::text)::numeric not between 0 and 100 or round((cell.value::text)::numeric,2)<>(cell.value::text)::numeric then raise exception 'Invalid grade or student' using errcode='23514';end if;
  end loop;
 end loop;
 for entry in select * from jsonb_each(doc->'marks') loop
  if not exists(select 1 from public.pilot_students where id=entry.key::uuid and class_id=room) or jsonb_typeof(entry.value)<>'object' then raise exception 'Invalid student marks' using errcode='23514';end if;
  for phase in select * from jsonb_each(entry.value) loop
   if phase.key not in ('one','two') or jsonb_typeof(phase.value)<>'object' then raise exception 'Invalid grade phase' using errcode='23514';end if;
   for mark in select * from jsonb_each(phase.value) loop
    if mark.key not in ('exam','homework','attitude') or jsonb_typeof(mark.value)<>'number' or (mark.value::text)::numeric not between 0 and 100 or round((mark.value::text)::numeric,2)<>(mark.value::text)::numeric then raise exception 'Invalid summary marks' using errcode='23514';end if;
   end loop;
  end loop;
 end loop;
 if (select count(*) from jsonb_object_keys(doc->'weights'))<>3 or not(doc->'weights' ?& array['one','two','semester']) then raise exception 'Invalid weights' using errcode='23514';end if;
 foreach key in array array['one','two','semester'] loop
  w:=doc->'weights'->key;
  if jsonb_typeof(w)<>'object' or (key='semester' and ((select count(*) from jsonb_object_keys(w))<>2 or not(w ?& array['one','two']))) or (key<>'semester' and ((select count(*) from jsonb_object_keys(w))<>4 or not(w ?& array['exam','quiz','homework','attitude']))) then raise exception 'Invalid weight components' using errcode='23514';end if;
  total:=0;
  for cell in select * from jsonb_each(w) loop
   if jsonb_typeof(cell.value)<>'number' or (cell.value::text)::numeric not between 0 and 100 then raise exception 'Invalid weight' using errcode='23514';end if;
   total:=total+(cell.value::text)::numeric;
  end loop;
  if total<>100 then raise exception 'Weights must total 100' using errcode='23514';end if;
 end loop;
end $$;
create function public.save_pilot_gradebook(target_class uuid,target_term uuid,target_book uuid,expected_version integer,subject_name text,grade_document jsonb,stop_using boolean default false) returns integer language plpgsql security definer set search_path='' as $$
declare room uuid;prior public.pilot_gradebooks%rowtype;
begin
 room:=pilot_private.lock_term_class(target_term);
 if room<>target_class or target_book is null or expected_version is null or expected_version<0 or stop_using is null or subject_name is null or char_length(btrim(subject_name)) not between 1 and 40 or not exists(select 1 from public.pilot_terms where id=target_term and active) then raise exception 'Gradebook term or input unavailable' using errcode='42501';end if;
 perform pilot_private.validate_grade_document(room,grade_document);
 select * into prior from public.pilot_gradebooks where id=target_book for update;
 if found then
  if prior.class_id<>room or prior.term_id<>target_term then raise exception 'Gradebook access denied' using errcode='42501';end if;
  if prior.document=grade_document and prior.name=btrim(subject_name) and prior.archived=stop_using then return prior.version;end if;
  if prior.version<>expected_version then raise exception 'Gradebook changed; reload before saving' using errcode='PT409';end if;
  update public.pilot_gradebooks set name=btrim(subject_name),document=grade_document,archived=stop_using,version=version+1,updated_at=now() where id=target_book returning version into expected_version;
 else
  if expected_version<>0 or stop_using or (select count(*) from public.pilot_gradebooks where class_id=room and term_id=target_term)>=30 then raise exception 'Invalid new gradebook' using errcode='23514';end if;
  insert into public.pilot_gradebooks(id,class_id,term_id,name,document) values(target_book,room,target_term,btrim(subject_name),grade_document);expected_version:=1;
 end if;
 return expected_version;
end $$;
revoke all on function pilot_private.validate_grade_document(uuid,jsonb) from public,anon,authenticated;
revoke all on function public.save_pilot_gradebook(uuid,uuid,uuid,integer,text,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.save_pilot_gradebook(uuid,uuid,uuid,integer,text,jsonb,boolean) to authenticated;
-- Include grades in teacher exports and encrypted backups. Guard the exact previous definitions.
do $$
declare fn text;definition text;
begin
 foreach fn in array array['public.export_pilot_class(uuid)','pilot_private.backup_class_export(uuid)'] loop
  definition:=pg_get_functiondef(fn::regprocedure);
  if position('''pilot_students'',''pilot_terms''' in definition)=0 then raise exception 'Unexpected export definition';end if;
  definition:=replace(definition,'''pilot_students'',''pilot_terms''','''pilot_gradebooks'',''pilot_students'',''pilot_terms''');
  definition:=regexp_replace(definition,$n$''schema_revision'',\s*[0-9]+$n$,$n$''schema_revision'',66$n$);
  execute definition;
 end loop;
end $$;
commit;
