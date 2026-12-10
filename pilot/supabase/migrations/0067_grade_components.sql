-- Extend only the existing teacher grade document; no new table or access grants.
begin;
create or replace function pilot_private.validate_grade_document(room uuid,doc jsonb) returns void language plpgsql set search_path='' as $$
declare e jsonb;entry record;cell record;phase record;mark record;w jsonb;key text;total numeric;seen text[]:=array[]::text[];items jsonb;item jsonb;ids text[]:=array[]::text[];names text[]:=array[]::text[];retired text[]:=array[]::text[];
begin
 if doc is null or jsonb_typeof(doc)<>'object' or octet_length(doc::text)>1000000 or (select count(*) from jsonb_object_keys(doc))<>(case when doc ? 'components' then 5 else 4 end) or not(doc ?& array['exams','scores','marks','weights']) or jsonb_typeof(doc->'exams')<>'array' or jsonb_array_length(doc->'exams')>100 or jsonb_typeof(doc->'scores')<>'object' or jsonb_typeof(doc->'marks')<>'object' or jsonb_typeof(doc->'weights')<>'object' then raise exception 'Invalid grade document' using errcode='23514';end if;
 items:=coalesce(doc->'components','[{"id":"exam","name":"大考","kind":"exam","archived":false},{"id":"quiz","name":"小考","kind":"quiz","archived":false},{"id":"homework","name":"作業","kind":"manual","archived":false},{"id":"attitude","name":"上課態度","kind":"manual","archived":false}]'::jsonb);
 if jsonb_typeof(items)<>'array' or jsonb_array_length(items) not between 1 and 20 then raise exception 'Invalid components' using errcode='23514';end if;
 for item in select value from jsonb_array_elements(items) loop
  if jsonb_typeof(item)<>'object' or (select count(*) from jsonb_object_keys(item))<>4 or not(item ?& array['id','name','kind','archived']) or exists(select 1 from jsonb_each(item) where value='null'::jsonb) or jsonb_typeof(item->'id')<>'string' or jsonb_typeof(item->'name')<>'string' or jsonb_typeof(item->'kind')<>'string' or jsonb_typeof(item->'archived')<>'boolean' or char_length(btrim(item->>'name')) not between 1 and 40 or item->>'kind' not in ('exam','quiz','manual') or (item->>'id')=any(ids) then raise exception 'Invalid component' using errcode='23514';end if;
  if item->>'id' not in ('exam','quiz','homework','attitude') then
   perform (item->>'id')::uuid;
   if item->>'kind'<>'manual' then raise exception 'Custom components must be manual' using errcode='23514';end if;
  elsif item->>'kind'<>(case item->>'id' when 'exam' then 'exam' when 'quiz' then 'quiz' else 'manual' end) then raise exception 'Invalid component kind' using errcode='23514';end if;
  ids:=array_append(ids,item->>'id');
  if (item->>'archived')::boolean then retired:=array_append(retired,item->>'id');
  else
   if lower(btrim(item->>'name'))=any(names) then raise exception 'Duplicate component name' using errcode='23514';end if;
   names:=array_append(names,lower(btrim(item->>'name')));
  end if;
 end loop;
 if cardinality(names)=0 then raise exception 'At least one active component required' using errcode='23514';end if;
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
    if (not(mark.key=any(ids)) or mark.key='quiz') or jsonb_typeof(mark.value)<>'number' or (mark.value::text)::numeric not between 0 and 100 or round((mark.value::text)::numeric,2)<>(mark.value::text)::numeric then raise exception 'Invalid summary marks' using errcode='23514';end if;
   end loop;
  end loop;
 end loop;
 if (select count(*) from jsonb_object_keys(doc->'weights'))<>3 or not(doc->'weights' ?& array['one','two','semester']) then raise exception 'Invalid weights' using errcode='23514';end if;
 foreach key in array array['one','two','semester'] loop
  w:=doc->'weights'->key;
  if jsonb_typeof(w)<>'object' or (key='semester' and ((select count(*) from jsonb_object_keys(w))<>2 or not(w ?& array['one','two']))) or (key<>'semester' and ((select count(*) from jsonb_object_keys(w))<>cardinality(ids) or not(w ?& ids))) then raise exception 'Invalid weight components' using errcode='23514';end if;
  total:=0;
  for cell in select * from jsonb_each(w) loop
   if jsonb_typeof(cell.value)<>'number' or (cell.value::text)::numeric not between 0 and 100 then raise exception 'Invalid weight' using errcode='23514';end if;
   if key<>'semester' and cell.key=any(retired) and (cell.value::text)::numeric<>0 then raise exception 'Removed component weight must be zero' using errcode='23514';end if;
   total:=total+(cell.value::text)::numeric;
  end loop;
  if total<>100 then raise exception 'Weights must total 100' using errcode='23514';end if;
 end loop;
end $$;
revoke all on function pilot_private.validate_grade_document(uuid,jsonb) from public,anon,authenticated;
do $$
declare fn text;definition text;
begin
 foreach fn in array array['public.export_pilot_class(uuid)','pilot_private.backup_class_export(uuid)'] loop
  definition:=pg_get_functiondef(fn::regprocedure);
  if position('pilot_gradebooks' in definition)=0 then raise exception 'Unexpected export definition';end if;
  definition:=regexp_replace(definition,$n$''schema_revision'',\s*[0-9]+$n$,$n$''schema_revision'',67$n$);
  execute definition;
 end loop;
end $$;
commit;
