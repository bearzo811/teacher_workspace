-- Forward-only provisioning repair for known pilot environments that omitted 0059.
-- Retains 0068 homework exceptions, 0072 redaction, 0073 learning gates and 0075 reward cycles.
begin;
do $repair$ begin
 if to_regprocedure('pilot_private.feature_selection(text[])') is null then
 execute $foundation$
alter table public.pilot_classes drop constraint pilot_known_modules;
alter table public.pilot_classes add constraint pilot_known_modules check(enabled_modules <@ array['base','contact','homework','routines','duty','passport','reading','rewards','levels','backpack','shop','collections','seating','notes','checklists']::text[] and array_position(enabled_modules,null) is null);
-- Additive migration only: no business rows, balances or automation switches changed.
update public.pilot_classes set enabled_modules=enabled_modules||array['base']||case when 'homework'=any(enabled_modules) and not('contact'=any(enabled_modules)) then array['contact'] else array[]::text[] end||case when 'rewards'=any(enabled_modules) then array['levels','backpack','shop','collections','seating','notes','checklists'] else array[]::text[] end where not('base'=any(enabled_modules));

create or replace function pilot_private.feature_selection(selected text[]) returns text[] language plpgsql immutable set search_path='' as $$
declare result text[];
begin
 if selected is null or not(selected <@ array['base','contact','homework','routines','duty','passport','reading','rewards','levels','backpack','shop','collections','seating','notes','checklists']::text[]) or array_position(selected,null) is not null then raise exception 'Unknown features' using errcode='23514';end if;
 result:=selected||array['base'];
 if not(selected && array['base','contact']) and 'homework'=any(selected) then result:=result||array['contact'];end if;
 -- Calls from the old six-module UI retain their original bundled meaning.
 if not(selected && array['base','contact']) and 'rewards'=any(selected) then result:=result||array['shop','backpack','levels'];end if;
 if 'shop'=any(result) then result:=result||array['rewards','backpack'];end if;
 if 'levels'=any(result) then result:=result||array['rewards'];end if;
 return array(select distinct value from unnest(result) value order by value);
end;$$;
-- Keep all existing module-off safety behaviour behind the new validated selection.
alter function public.configure_pilot_modules(uuid,text[]) rename to configure_modules_before_59;
alter function public.configure_modules_before_59(uuid,text[]) set schema pilot_private;
revoke all on function pilot_private.configure_modules_before_59(uuid,text[]) from public,anon,authenticated;
create or replace function public.configure_pilot_modules(target_class uuid,selected_modules text[]) returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.require_teacher();next_modules text[]:=pilot_private.feature_selection(selected_modules);shop public.pilot_shop_settings%rowtype;
begin
 perform 1 from public.pilot_classes where id=target_class and owner_id=who and deleted_at is null for update;
 if not found then raise exception 'Class access denied' using errcode='42501';end if;
 if not('shop'=any(next_modules)) then
  select * into shop from public.pilot_shop_settings where class_id=target_class;
  if shop.is_open then
   insert into public.pilot_shop_setting_history(class_id,version,is_open,actor_id) values(target_class,shop.version+1,false,who);
   update public.pilot_shop_settings set is_open=false,version=shop.version+1,actor_id=who,updated_at=now() where class_id=target_class;
  end if;
 end if;
 perform pilot_private.configure_modules_before_59(target_class,next_modules);
 update public.pilot_routine_reward_settings set enabled=false where class_id=target_class and enabled and not(next_modules @> array['routines','rewards']);
 update public.pilot_homework_reward_settings set enabled=false where class_id=target_class and enabled and not(next_modules @> array['homework','rewards']);
 update public.pilot_passport_reward_settings set enabled=false where class_id=target_class and enabled and not(next_modules @> array['passport','rewards']);
 update public.pilot_reading_reward_settings set enabled=false where class_id=target_class and enabled and not(next_modules @> array['reading','rewards']);
 update public.pilot_passport_overdue_settings set enabled=false where class_id=target_class and enabled and not(next_modules @> array['passport','rewards']);
end;$$;
revoke all on function public.configure_pilot_modules(uuid,text[]) from public,anon;grant execute on function public.configure_pilot_modules(uuid,text[]) to authenticated;
create or replace function public.configure_pilot_features(target_class uuid,selected_modules text[],expected_modules text[]) returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.require_teacher();current_modules text[];
begin
 select enabled_modules into current_modules from public.pilot_classes where id=target_class and owner_id=who and deleted_at is null for update;
 if not found then raise exception 'Class access denied' using errcode='42501';end if;
 if expected_modules is null or not(current_modules @> expected_modules and expected_modules @> current_modules) then raise exception 'Feature selection changed' using errcode='23514';end if;
 if selected_modules is null then raise exception 'Modules required' using errcode='23514';end if;
 perform public.configure_pilot_modules(target_class,selected_modules||array['base']);
end;$$;
revoke all on function public.configure_pilot_features(uuid,text[],text[]) from public,anon;grant execute on function public.configure_pilot_features(uuid,text[],text[]) to authenticated;

create table public.pilot_contact_entries(class_id uuid not null references public.pilot_classes(id) on delete cascade,day date not null check(day between '2000-01-01' and '2100-12-31'),content text not null default '' check(char_length(content)<=5000),version integer not null check(version>0),updated_at timestamptz not null default now(),primary key(class_id,day));
alter table public.pilot_contact_entries enable row level security;
revoke all on public.pilot_contact_entries from public,anon,authenticated;grant select on public.pilot_contact_entries to authenticated;
create policy contact_entry_owner on public.pilot_contact_entries for select to authenticated using(exists(select 1 from public.pilot_classes c where c.id=class_id and 'contact'=any(c.enabled_modules)));
create or replace function public.save_pilot_contact_entry(target_class uuid,target_day date,entry_content text,expected_version integer) returns integer language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.require_teacher();prior public.pilot_contact_entries%rowtype;
begin
 perform 1 from public.pilot_classes where id=target_class and owner_id=who and deleted_at is null and 'contact'=any(enabled_modules) for update;
 if not found then raise exception 'Contact access denied' using errcode='42501';end if;
 if target_day is null or entry_content is null or expected_version is null then raise exception 'Fields required' using errcode='23514';end if;
 select * into prior from public.pilot_contact_entries where class_id=target_class and day=target_day;
 if coalesce(prior.version,0)<>expected_version then raise exception 'Contact version changed' using errcode='23514';end if;
 insert into public.pilot_contact_entries(class_id,day,content,version) values(target_class,target_day,btrim(entry_content),expected_version+1) on conflict(class_id,day) do update set content=excluded.content,version=excluded.version,updated_at=now();
 return expected_version+1;
end;$$;
revoke all on function public.save_pilot_contact_entry(uuid,date,text,integer) from public,anon;grant execute on function public.save_pilot_contact_entry(uuid,date,text,integer) to authenticated;

-- Narrow existing shop/backpack entry points. Preserve transaction, identity and request checks.
do $$
declare item record;source text;needle text;replacement text;
begin
 for item in select p.oid,p.proname,n.nspname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','pilot_private') and p.proname in ('save_pilot_shop_item','archive_pilot_shop_item','lock_backpack_class','shop_eligibility_before_73','get_pilot_display_shop','get_pilot_display_backpack','request_pilot_display_reward') loop
 source:=pg_get_functiondef(item.oid);
 if item.proname in ('save_pilot_shop_item','archive_pilot_shop_item') then needle:=$n$'rewards'=any(enabled_modules)$n$;replacement:=$n$enabled_modules && array['shop','backpack']$n$;
 elsif item.proname in ('lock_backpack_class','request_pilot_display_reward') then needle:=$n$'rewards'=any(enabled_modules)$n$;replacement:=$n$'backpack'=any(enabled_modules)$n$;
 elsif item.proname='shop_eligibility_before_73' then needle:=$n$'rewards'=any(enabled_modules)$n$;replacement:=$n$enabled_modules @> array['shop','rewards','backpack']$n$;
 elsif item.proname='get_pilot_display_shop' then needle:=$n$'rewards'=any(room.enabled_modules)$n$;replacement:=$n$'shop'=any(room.enabled_modules)$n$;
 else needle:=$n$'rewards'=any(room.enabled_modules)$n$;replacement:=$n$'backpack'=any(room.enabled_modules)$n$;end if;
 if position(needle in source)=0 then raise exception 'Unexpected feature function %',item.proname;end if;execute replace(source,needle,replacement);
 end loop;
end $$;
-- Shop close remains possible after removal; opening requires its selected dependencies.
do $$ declare source text;needle text:=$n$if open_shop is null$n$;begin
 source:=pg_get_functiondef('public.configure_pilot_shop(uuid,boolean,integer)'::regprocedure);
 if position(needle in source)=0 then raise exception 'Unexpected shop settings';end if;
 execute replace(source,needle,$n$if open_shop and not exists(select 1 from public.pilot_classes where id=target_class and enabled_modules @> array['shop','backpack','rewards']) then raise exception 'Shop module required' using errcode='23514';end if;
 if open_shop is null$n$);
end $$;
-- Independent gifts do not require a coin account; history remains owner-only.
alter policy shop_catalog_owner on public.pilot_shop_items using(exists(select 1 from public.pilot_classes c where c.id=class_id and c.enabled_modules && array['shop','backpack']));
alter policy backpack_owner on public.pilot_student_rewards using(exists(select 1 from public.pilot_classes c where c.id=class_id and 'backpack'=any(c.enabled_modules)));
alter policy backpack_history_owner on public.pilot_reward_history using(exists(select 1 from public.pilot_classes c where c.id=class_id and 'backpack'=any(c.enabled_modules)));
-- XP is opt-in for new effects. Existing effects keep their original reversal amounts.
do $$ declare source text;needle text:=$n$(rules.rules->>'routine_xp')::integer$n$;begin
 source:=pg_get_functiondef('pilot_private.apply_routine_reward()'::regprocedure);if position(needle in source)=0 then raise exception 'Unexpected XP effect';end if;
 execute replace(source,needle,$n$case when exists(select 1 from public.pilot_classes where id=new.class_id and 'levels'=any(enabled_modules)) then (rules.rules->>'routine_xp')::integer else 0 end$n$);
 source:=pg_get_functiondef('public.adjust_pilot_rewards(uuid,uuid,uuid,integer,integer,text)'::regprocedure);needle:=$n$if request_key is null$n$;if position(needle in source)=0 then raise exception 'Unexpected XP adjustment';end if;
 execute replace(source,needle,$n$if xp>0 and not exists(select 1 from public.pilot_classes where id=target_class and 'levels'=any(enabled_modules)) then raise exception 'XP module required' using errcode='23514';end if;
 if request_key is null$n$);
end $$;
-- Basic contact text is visible to this class's paired whiteboard, independent of homework.
alter function public.display_contact_before_68(text,uuid) rename to display_contact_before_59;
alter function public.display_contact_before_59(text,uuid) set schema pilot_private;
revoke all on function pilot_private.display_contact_before_59(text,uuid) from public,anon,authenticated;
create or replace function public.display_contact_before_68(device_token text,selected_student uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare classroom uuid:=pilot_private.require_display(device_token);result jsonb;entry text;
begin
 result:=pilot_private.display_contact_before_59(device_token,selected_student);
 select e.content into entry from public.pilot_contact_entries e join public.pilot_classes c on c.id=e.class_id where e.class_id=classroom and e.day=pilot_private.display_today() and 'contact'=any(c.enabled_modules);
 if not exists(select 1 from public.pilot_classes where id=classroom and 'homework'=any(enabled_modules)) and exists(select 1 from public.pilot_classes where id=classroom and 'contact'=any(enabled_modules)) then
 select concat_ws(E'\n',nullif(entry,''),nullif(d.notes,'')) into entry from (select 1) base left join public.pilot_terms t on t.class_id=classroom and t.active left join public.pilot_contact_days d on d.class_id=classroom and d.term_id=t.id and d.day=pilot_private.display_today();
 result:=result||jsonb_build_object('assigned',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'name',b.name,'content',a.content,'due_day',a.due_day) order by a.id) from public.pilot_assignments a join public.pilot_terms t on t.id=a.term_id and t.class_id=a.class_id join public.pilot_workbooks b on b.id=a.workbook_id and b.class_id=a.class_id where a.class_id=classroom and t.active and a.contact_day=pilot_private.display_today() and not a.archived),'[]'::jsonb));
 end if;
 return result||jsonb_build_object('contact_enabled',exists(select 1 from public.pilot_classes where id=classroom and 'contact'=any(enabled_modules)),'contact_exists',coalesce((result->>'contact_exists')::boolean,false) or coalesce(entry,'')<>'' or jsonb_array_length(coalesce(result->'assigned','[]'::jsonb))>0,'notes',concat_ws(E'\n',nullif(result->>'notes',''),nullif(entry,'')));
end;$$;
revoke all on function public.display_contact_before_68(text,uuid) from public,anon,authenticated;
create or replace function public.add_pilot_students_batch(target_class uuid,student_names text[]) returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.require_teacher();student_name text;seat integer:=0;
begin
 perform 1 from public.pilot_classes where id=target_class and owner_id=who and deleted_at is null for update;
 if not found then raise exception 'Class access denied' using errcode='42501';end if;
 if student_names is null or cardinality(student_names) not between 1 and 35 or exists(select 1 from public.pilot_students where class_id=target_class) then raise exception 'Empty roster required, 1 to 35 names' using errcode='23514';end if;
 foreach student_name in array student_names loop
  if student_name is null or char_length(btrim(student_name)) not between 1 and 80 then raise exception 'Name required' using errcode='23514';end if;
  seat:=seat+1;perform public.add_pilot_student(target_class,seat,btrim(student_name));
 end loop;
end;$$;
revoke all on function public.add_pilot_students_batch(uuid,text[]) from public,anon,authenticated;grant execute on function public.add_pilot_students_batch(uuid,text[]) to authenticated;
-- Existing contact-copy task can connect to either kind of contact book.
do $$ declare source text;needle text;begin
 source:=pg_get_functiondef('public.set_pilot_routine_check(uuid,uuid,uuid,date,text,boolean)'::regprocedure);
 needle:=$n$if routine_key='contact_book_copied' and is_completed and ($n$;
 if position(needle in source)=0 then raise exception 'Unexpected routine contact guard';end if;
 source:=replace(source,needle,$n$if routine_key='contact_book_copied' and is_completed and not exists(select 1 from public.pilot_contact_entries where class_id=target_class and day=target_day and content<>'') and ($n$);
 source:=replace(source,$n$'homework'=any(enabled_modules)$n$,$n$enabled_modules && array['contact','homework']$n$);execute source;
 source:=pg_get_functiondef('public.complete_pilot_display_routine(text,uuid,text,uuid)'::regprocedure);needle:=$n$if routine_key='contact_book_copied' and ($n$;
 if position(needle in source)=0 then raise exception 'Unexpected display contact guard';end if;
 source:=replace(source,needle,$n$if routine_key='contact_book_copied' and not exists(select 1 from public.pilot_contact_entries where class_id=classroom and day=today and content<>'') and ($n$);execute replace(source,$n$'homework'=any(enabled_modules)$n$,$n$enabled_modules && array['contact','homework']$n$);
 source:=pg_get_functiondef('public.get_pilot_workspace_queue(uuid,integer,integer,integer)'::regprocedure);needle:=$n$if 'rewards'=any(room.enabled_modules) then$n$;
 if position(needle in source)=0 then raise exception 'Unexpected backpack queue guard';end if;
 execute replace(source,needle,$n$if 'backpack'=any(room.enabled_modules) then$n$);
 source:=pg_get_functiondef('pilot_private.apply_routine_reward()'::regprocedure);needle:=$n$coins_delta:=effect.coins; xp_delta:=effect.xp;$n$;
 if position(needle in source)=0 then raise exception 'Unexpected routine XP replay';end if;
 execute replace(source,needle,$n$if effect.xp>0 and not exists(select 1 from public.pilot_classes where id=new.class_id and 'levels'=any(enabled_modules)) then
   update public.pilot_routine_reward_effects set xp=0 where class_id=new.class_id and student_id=new.student_id and day=new.day and task_key=new.task_key;effect.xp:=0;
  end if;
  coins_delta:=effect.coins; xp_delta:=effect.xp;$n$);
end $$;
-- Device navigation reflects selected modules; display authorization is unchanged.
do $$ declare source text;needle text;begin
 source:=pg_get_functiondef('public.get_pilot_display_context(text)'::regprocedure);needle:=$n$jsonb_build_object('class_name',name)$n$;if position(needle in source)=0 then raise exception 'Unexpected display context';end if;execute replace(source,needle,$n$jsonb_build_object('class_name',name,'enabled_modules',enabled_modules)$n$);
 source:=pg_get_functiondef('public.display_points_before_72(text)'::regprocedure);
 needle:=$n$select 'rewards'=any(enabled_modules) into enabled$n$;
 if position(needle in source)=0 then raise exception 'Unexpected display points';end if;
 source:=replace(source,needle,$n$select enabled_modules && array['rewards','backpack'] into enabled$n$);
 source:=replace(source,$n$return jsonb_build_object('enabled',true$n$,$n$return jsonb_build_object('enabled_modules',(select enabled_modules from public.pilot_classes where id=classroom),'enabled',true$n$);
 source:=replace(source,$n$coalesce(b.coin_net,0)$n$,$n$case when exists(select 1 from public.pilot_classes where id=classroom and 'rewards'=any(enabled_modules)) then coalesce(b.coin_net,0) else 0 end$n$);
 source:=replace(source,$n$coalesce(b.xp_total,0)$n$,$n$case when exists(select 1 from public.pilot_classes where id=classroom and 'levels'=any(enabled_modules)) then coalesce(b.xp_total,0) else 0 end$n$);
 execute source;
end $$;
create or replace function public.get_pilot_module_setup(target_class uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.require_teacher();term uuid;
begin
 perform 1 from public.pilot_classes where id=target_class and owner_id=who and deleted_at is null;
 if not found then raise exception 'Setup access denied' using errcode='42501';end if;
 select id into term from public.pilot_terms where class_id=target_class and active;
 return jsonb_build_object('roster',exists(select 1 from public.pilot_students where class_id=target_class and deleted_at is null),'term',term is not null,'workbook',exists(select 1 from public.pilot_workbooks where class_id=target_class and not archived),'passport',exists(select 1 from public.pilot_passports where class_id=target_class and term_id=term and not archived),'duty',exists(select 1 from public.pilot_duty_plans where class_id=target_class and term_id=term),'rules',exists(select 1 from public.pilot_reward_rules where class_id=target_class));
end;$$;
revoke all on function public.get_pilot_module_setup(uuid) from public,anon,authenticated;grant execute on function public.get_pilot_module_setup(uuid) to authenticated;
-- First setup is atomic: class name and complete roster succeed together.
create or replace function public.create_pilot_class_with_roster(class_name text,student_names text[]) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 result:=public.create_pilot_class_with_modules(class_name,array['base','contact']);
 perform public.add_pilot_students_batch(result,student_names);
 return result;
end;$$;
revoke all on function public.create_pilot_class_with_roster(text,text[]) from public,anon,authenticated;grant execute on function public.create_pilot_class_with_roster(text,text[]) to authenticated;
revoke all on function pilot_private.feature_selection(text[]) from public,anon,authenticated;

-- Writing a contact-book assignment does not enable student homework checking.
create or replace function pilot_private.lock_contact_authoring_class(target_class uuid) returns void language plpgsql security definer set search_path='' as $$
declare teacher uuid:=pilot_private.require_teacher();
begin
 perform 1 from public.pilot_classes where id=target_class and owner_id=teacher and deleted_at is null and enabled_modules && array['contact','homework'] for update;
 if not found then raise exception 'Contact authoring access denied' using errcode='42501';end if;
end;$$;
revoke all on function pilot_private.lock_contact_authoring_class(uuid) from public,anon,authenticated;
do $$ declare name text;source text;needle text:='pilot_private.lock_homework_class(target_class)';begin
 foreach name in array array['public.save_pilot_workbook(uuid,uuid,text,text)','public.archive_pilot_workbook(uuid,uuid,boolean)','pilot_private.contact_scope(uuid,uuid,date)','public.archive_pilot_assignment(uuid,uuid,boolean)'] loop
  source:=pg_get_functiondef(name::regprocedure);if position(needle in source)=0 then raise exception 'Unexpected contact authoring function %',name;end if;
  execute replace(source,needle,'pilot_private.lock_contact_authoring_class(target_class)');
 end loop;
end $$;
alter policy workbook_owner on public.pilot_workbooks using(exists(select 1 from public.pilot_classes c where c.id=class_id and c.enabled_modules && array['contact','homework']));
alter policy contact_owner on public.pilot_contact_days using(exists(select 1 from public.pilot_classes c where c.id=class_id and c.enabled_modules && array['contact','homework']));
alter policy assignment_owner on public.pilot_assignments using(exists(select 1 from public.pilot_classes c where c.id=class_id and c.enabled_modules && array['contact','homework']));


$foundation$;
 end if;
end $repair$;
do $$declare fn text;s text;begin foreach fn in array array['public.export_pilot_class(uuid)','pilot_private.backup_class_export(uuid)'] loop
 s:=pg_get_functiondef(fn::regprocedure);
 if position('''pilot_contact_entries''' in s)=0 then
  if position('''pilot_students'',''pilot_terms''' in s)=0 then raise exception 'Unexpected export layout';end if;
  s:=replace(s,'''pilot_students'',''pilot_terms''','''pilot_contact_entries'',''pilot_students'',''pilot_terms''');
 end if;
 s:=regexp_replace(s,$n$''schema_revision'',\s*[0-9]+$n$,$n$''schema_revision'',76$n$);execute s;
end loop;end $$;
commit;
