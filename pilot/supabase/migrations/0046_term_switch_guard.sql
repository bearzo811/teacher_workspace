-- Local preparation only: deploy the guarded application and enable its flag
-- together with this migration. No business data, rewards or schedules change.
begin;
create table pilot_private.term_switch_versions (
 class_id uuid primary key references public.pilot_classes(id),
 version uuid not null default gen_random_uuid()
);
alter table pilot_private.term_switch_versions enable row level security;
revoke all on pilot_private.term_switch_versions from public,anon,authenticated;
insert into pilot_private.term_switch_versions(class_id) select id from public.pilot_classes;
create function pilot_private.rotate_term_switch_version() returns trigger
language plpgsql security definer set search_path='' as $$
declare target_class uuid;
begin
 target_class:=case when tg_op='DELETE' then old.class_id else new.class_id end;
 insert into pilot_private.term_switch_versions(class_id,version) values(target_class,gen_random_uuid())
 on conflict(class_id) do update set version=excluded.version;
 return null;
end;
$$;
revoke all on function pilot_private.rotate_term_switch_version() from public,anon,authenticated;
create trigger pilot_term_switch_version after insert or update or delete on public.pilot_terms
 for each row execute function pilot_private.rotate_term_switch_version();
create function public.get_pilot_term_switch_context(target_class uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare teacher uuid:=pilot_private.require_teacher(); token uuid; active_term uuid; terms jsonb;
begin
 perform 1 from public.pilot_classes where id=target_class and owner_id=teacher and deleted_at is null for update;
 if not found then raise exception 'Term access denied' using errcode='42501'; end if;
 insert into pilot_private.term_switch_versions(class_id) values(target_class) on conflict do nothing;
 select version into token from pilot_private.term_switch_versions where class_id=target_class;
 select id into active_term from public.pilot_terms where class_id=target_class and active;
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'start_date',start_date,'end_date',end_date,'active',active) order by start_date desc,id),'[]'::jsonb)
 into terms from public.pilot_terms where class_id=target_class;
 return jsonb_build_object('version',token,'active_term',active_term,'terms',terms);
end;
$$;
create function public.activate_pilot_term_checked(target_term uuid,expected_version uuid) returns void
language plpgsql security definer set search_path='' as $$
declare classroom uuid:=pilot_private.lock_term_class(target_term); current_version uuid;
begin
 -- Retrying the already active target is a no-op, never a switch back.
 if exists(select 1 from public.pilot_terms where id=target_term and class_id=classroom and active) then return; end if;
 select version into current_version from pilot_private.term_switch_versions where class_id=classroom;
 if expected_version is null or current_version is null or expected_version<>current_version
 then raise exception 'Term selection changed' using errcode='40001'; end if;
 perform public.activate_pilot_term(target_term);
end;
$$;
revoke all on function public.get_pilot_term_switch_context(uuid),public.activate_pilot_term_checked(uuid,uuid) from public,anon,authenticated;
grant execute on function public.get_pilot_term_switch_context(uuid),public.activate_pilot_term_checked(uuid,uuid) to authenticated;
-- Prevent bypass through the previous unchecked entry point.
revoke all on function public.activate_pilot_term(uuid) from public,anon,authenticated;
commit;
