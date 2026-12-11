-- One collection record can be written from the contact book, without duplicate entry or reward restrictions.
begin;
alter table public.pilot_teacher_tools add constraint pilot_teacher_tool_class_identity unique(class_id,id);
create table public.pilot_contact_collection_links(
 tool_id uuid primary key,class_id uuid not null references public.pilot_classes(id) on delete cascade,
 contact_day date not null check(contact_day between date '2000-01-01' and date '2100-12-31'),
 foreign key(class_id,tool_id) references public.pilot_teacher_tools(class_id,id) on delete cascade
);
create index contact_collection_day on public.pilot_contact_collection_links(class_id,contact_day);
alter table public.pilot_contact_collection_links enable row level security;revoke all on public.pilot_contact_collection_links from public,anon,authenticated;grant select on public.pilot_contact_collection_links to authenticated;
create policy contact_collection_owner on public.pilot_contact_collection_links for select to authenticated using(exists(select 1 from public.pilot_classes c where c.id=class_id));
create function public.save_pilot_contact_collection(room uuid,record uuid,day date,title text,category text,due_day date,archived boolean,expected_version integer) returns integer language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.require_teacher();prior public.pilot_teacher_tools%rowtype;linked public.pilot_contact_collection_links%rowtype;term uuid;payload jsonb;result integer;begin
 perform 1 from public.pilot_classes where id=room and owner_id=who and deleted_at is null and 'collections'=any(enabled_modules) and enabled_modules&&array['contact','homework'] for update;
 if not found then raise exception 'Contact collection access denied' using errcode='42501';end if;
 if day is null or day not between date '2000-01-01' and date '2100-12-31' or due_day is not null and (due_day<day or due_day>'2100-12-31') then raise exception 'Invalid collection date' using errcode='23514';end if;
 select * into prior from public.pilot_teacher_tools where id=record for update;select * into linked from public.pilot_contact_collection_links where tool_id=record;
 if prior.id is not null and (prior.class_id<>room or prior.kind<>'collections' or linked.class_id is distinct from room or linked.contact_day<>day) then raise exception 'Collection scope changed' using errcode='42501';end if;
 if prior.id is null and (select count(*) from public.pilot_contact_collection_links where class_id=room and contact_day=day)>=50 then raise exception 'Daily collection limit reached' using errcode='23514';end if;
 if prior.id is null then
 select id into term from public.pilot_terms where class_id=room and active and day between start_date and end_date;
 select jsonb_build_object('category',category,'due_day',due_day,'amount',null,'students',coalesce(jsonb_agg(id order by seat),'[]'::jsonb),'received','[]'::jsonb) into payload from public.pilot_students where class_id=room and deleted_at is null;
 else term:=prior.term_id;payload:=prior.payload||jsonb_build_object('category',category,'due_day',due_day);end if;
 result:=public.save_pilot_teacher_tool(room,record,term,'collections',title,payload,archived,expected_version);
 insert into public.pilot_contact_collection_links(tool_id,class_id,contact_day) values(record,room,day) on conflict(tool_id) do nothing;return result;
end $$;
revoke all on function public.save_pilot_contact_collection(uuid,uuid,date,text,text,date,boolean,integer) from public,anon,authenticated;grant execute on function public.save_pilot_contact_collection(uuid,uuid,date,text,text,date,boolean,integer) to authenticated;
create function pilot_private.has_contact_collection(room uuid,day date) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.pilot_contact_collection_links l join public.pilot_teacher_tools t on t.class_id=l.class_id and t.id=l.tool_id and t.kind='collections' and not t.archived join public.pilot_classes c on c.id=l.class_id and c.deleted_at is null and 'collections'=any(c.enabled_modules) and c.enabled_modules&&array['contact','homework'] where l.class_id=room and l.contact_day=day)
$$;
revoke all on function pilot_private.has_contact_collection(uuid,date) from public,anon,authenticated;
-- Extend existing contact-presence checks; retain device, attendance, date, version and reward protections.
do $$declare fn text;s text;needle text;replacement text;begin
 foreach fn in array array['public.set_pilot_routine_check(uuid,uuid,uuid,date,text,boolean)','public.complete_pilot_display_routine(text,uuid,text,uuid)','public.set_pilot_display_contact_task(text,uuid,text,boolean,boolean,timestamptz,uuid)'] loop
 s:=pg_get_functiondef(fn::regprocedure);
 if fn='public.set_pilot_routine_check(uuid,uuid,uuid,date,text,boolean)' then
 needle:='exists(select 1 from public.pilot_contact_days where class_id=target_class and term_id=target_term and day=target_day)';replacement:='('||needle||' or pilot_private.has_contact_collection(target_class,target_day))';
 else needle:='exists(select 1 from public.pilot_contact_days where class_id=classroom and term_id=term and day=today)';replacement:='('||needle||' or pilot_private.has_contact_collection(classroom,today))';end if;
 if position(needle in s)=0 then raise exception 'Unexpected contact presence guard: %',fn;end if;execute replace(s,needle,replacement);
 end loop;
end $$;
alter function public.get_pilot_display_contact(text,uuid) rename to display_contact_before_82;
alter function public.display_contact_before_82(text,uuid) set schema pilot_private;
revoke all on function pilot_private.display_contact_before_82(text,uuid) from public,anon,authenticated;
create function public.get_pilot_display_contact(device_token text,selected_student uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare room uuid:=pilot_private.require_display(device_token);data jsonb;items jsonb;begin
 data:=pilot_private.display_contact_before_82(device_token,selected_student);
 if not pilot_private.has_contact_collection(room,(data->>'day')::date) then return data;end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'name','','content',t.title,'due_day',t.payload->>'due_day') order by t.id),'[]'::jsonb) into items from public.pilot_contact_collection_links l join public.pilot_teacher_tools t on t.class_id=l.class_id and t.id=l.tool_id and t.kind='collections' and not t.archived where l.class_id=room and l.contact_day=(data->>'day')::date;
 return data||jsonb_build_object('contact_exists',true,'assigned',coalesce(data->'assigned','[]'::jsonb)||items);
end $$;
revoke all on function public.get_pilot_display_contact(text,uuid) from public,anon,authenticated;grant execute on function public.get_pilot_display_contact(text,uuid) to anon,authenticated;
-- If the existing empty-passport deletion is used, remove its empty generated identity too.
-- Class erasure remains governed by its existing cascade/order, not by this interactive guard.
create function pilot_private.remove_empty_registered_passport() returns trigger language plpgsql security definer set search_path='' as $$begin
 if not exists(select 1 from public.pilot_classes where id=old.class_id and deleted_at is null) then return old;end if;
 if exists(select 1 from public.pilot_custom_checks c join public.pilot_custom_tasks t on t.id=c.task_id where t.class_id=old.class_id and t.source_type='passport' and t.source_key=old.id::text) then raise exception 'Registered passport has history' using errcode='23514';end if;
 delete from public.pilot_custom_tasks where class_id=old.class_id and source_type='passport' and source_key=old.id::text;return old;
end $$;
revoke all on function pilot_private.remove_empty_registered_passport() from public,anon,authenticated;
create trigger remove_empty_registered_passport after delete on public.pilot_passports for each row execute function pilot_private.remove_empty_registered_passport();
do $$declare fn text;s text;begin foreach fn in array array['public.export_pilot_class(uuid)','pilot_private.backup_class_export(uuid)'] loop s:=pg_get_functiondef(fn::regprocedure);if position('''pilot_teacher_tools''' in s)=0 then raise exception 'Unexpected export';end if;s:=replace(s,'''pilot_teacher_tools''','''pilot_contact_collection_links'',''pilot_teacher_tools''');s:=regexp_replace(s,$n$''schema_revision'',\s*[0-9]+$n$,$n$''schema_revision'',82$n$);execute s;end loop;end $$;
notify pgrst, 'reload schema';
commit;
