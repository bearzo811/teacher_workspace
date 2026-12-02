-- Independent optional reading activities. Existing classes keep both; no record or reward is rewritten.
begin;
alter table public.pilot_classes add column reading_kinds text[] not null default array['newspaper','reflection']::text[], add column reading_kinds_version integer not null default 0;
alter table public.pilot_classes add constraint pilot_reading_kinds_valid check(reading_kinds in (array[]::text[],array['newspaper']::text[],array['reflection']::text[],array['newspaper','reflection']::text[]));
create function public.configure_pilot_reading_kinds(target_class uuid,selected_kinds text[],expected_version integer) returns void language plpgsql security definer set search_path='' as $$
declare teacher uuid:=pilot_private.require_teacher(); current_version integer; normalized text[];
begin
 if selected_kinds is null or not(selected_kinds <@ array['newspaper','reflection']::text[]) or array_position(selected_kinds,null) is not null then raise exception 'Invalid reading kinds' using errcode='23514'; end if;
 select reading_kinds_version into current_version from public.pilot_classes where id=target_class and owner_id=teacher and deleted_at is null and 'reading'=any(enabled_modules) for update;
 if not found then raise exception 'Reading class access denied' using errcode='42501'; end if;
 if expected_version is distinct from current_version then raise exception 'Reading settings changed' using errcode='40001'; end if;
 select coalesce(array_agg(k order by n),'{}'::text[]) into normalized from unnest(array['newspaper','reflection']) with ordinality t(k,n) where k=any(selected_kinds);
 update public.pilot_classes set reading_kinds=normalized,reading_kinds_version=current_version+1 where id=target_class;
end;$$;
revoke all on function public.configure_pilot_reading_kinds(uuid,text[],integer) from public,anon,authenticated;
grant execute on function public.configure_pilot_reading_kinds(uuid,text[],integer) to authenticated;
create function pilot_private.guard_reading_kind() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.pilot_classes where id=new.class_id and deleted_at is null and 'reading'=any(enabled_modules) and new.kind=any(reading_kinds)) then raise exception 'Reading kind disabled' using errcode='42501'; end if;
 return new;
end;$$;
revoke all on function pilot_private.guard_reading_kind() from public,anon,authenticated;
create trigger pilot_reading_kind_guard before insert or update on public.pilot_reading_checks for each row execute function pilot_private.guard_reading_kind();
-- Keep the mature transaction/reward logic intact; restrict the generated obligations and display payload.
do $$
declare source text; patched text;
begin
 select pg_get_functiondef('pilot_private.shop_eligibility(uuid,uuid)'::regprocedure) into source;
 patched:=replace(source,'cross join (values(''newspaper''),(''reflection'')) k(kind)','cross join unnest(classroom.reading_kinds) k(kind)');
 if patched=source then raise exception 'shop eligibility patch target missing'; end if;
 patched:=replace(patched,$old$term_ready:=found or not(classroom.enabled_modules && array['homework','passport','reading']);$old$,$new$term_ready:=found or not((classroom.enabled_modules && array['homework','passport']) or ('reading'=any(classroom.enabled_modules) and cardinality(classroom.reading_kinds)>0));$new$);execute patched;
 select pg_get_functiondef('public.complete_pilot_display_learning(text,uuid,text,uuid,integer,text,date,uuid)'::regprocedure) into source;
 patched:=replace(source,'if extract(day from target_month)<>1', 'if not exists(select 1 from public.pilot_classes where id=classroom and reading_kind=any(reading_kinds)) then raise exception ''Reading kind disabled'' using errcode=''42501''; end if; if extract(day from target_month)<>1');
 if patched=source then raise exception 'display completion patch target missing'; end if;execute patched;
 select pg_get_functiondef('public.get_pilot_display_learning(text,uuid)'::regprocedure) into source;
 patched:=replace(source,'h.term_id=term.id and s.deleted_at is null','h.term_id=term.id and h.kind=any(room.reading_kinds) and s.deleted_at is null');
 patched:=replace(patched,'''reading_enabled'',''reading''=any(room.enabled_modules),','''reading_enabled'',''reading''=any(room.enabled_modules) and cardinality(room.reading_kinds)>0,''reading_kinds'',to_jsonb(room.reading_kinds),');
 if patched=source or position('to_jsonb(room.reading_kinds)' in patched)=0 then raise exception 'display patch target missing'; end if;execute patched;
end;$$;
do $$
declare signature text; source text;
begin
 foreach signature in array array['public.export_pilot_class(uuid)','pilot_private.backup_class_export(uuid)'] loop
 source:=pg_get_functiondef(signature::regprocedure);
 if position($n$''schema_revision'',50$n$ in source)=0 then raise exception 'Unexpected export revision'; end if;
 execute replace(source,$n$''schema_revision'',50$n$,$n$''schema_revision'',54$n$);
 end loop;
end;$$;
notify pgrst,'reload schema';
commit;
