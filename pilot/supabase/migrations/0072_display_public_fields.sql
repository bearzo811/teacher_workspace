-- Public whiteboard presentation controls, independent of purchase eligibility.
begin;
alter table public.pilot_display_settings add column public_fields jsonb not null default '{"debt_names":true,"coins":true,"levels":true}'::jsonb check(jsonb_typeof(public_fields)='object' and public_fields ?& array['debt_names','coins','levels']);
create function public.save_pilot_display_public_fields(room uuid,fields jsonb,expected_version integer) returns integer language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.require_teacher();v integer;prior jsonb;begin
 perform 1 from public.pilot_classes where id=room and owner_id=who and deleted_at is null for update;if not found then raise exception 'Class access denied' using errcode='42501';end if;
 if fields is null or jsonb_typeof(fields)<>'object' or (select count(*) from jsonb_object_keys(fields))<>3 or not(fields ?& array['debt_names','coins','levels']) or exists(select 1 from jsonb_each(fields) where jsonb_typeof(value)<>'boolean') or expected_version is null or expected_version<0 then raise exception 'Invalid public fields' using errcode='23514';end if;
 select version,public_fields into v,prior from public.pilot_display_settings where class_id=room;if prior=fields then return v;end if;if coalesce(v,0)<>expected_version then raise exception 'Settings changed' using errcode='PT409';end if;v:=coalesce(v,0)+1;
 insert into public.pilot_display_settings(class_id,public_fields,version) values(room,fields,v) on conflict(class_id) do update set public_fields=excluded.public_fields,version=excluded.version,updated_at=now();return v;
end $$;
revoke all on function public.save_pilot_display_public_fields(uuid,jsonb,integer) from public,anon,authenticated;grant execute on function public.save_pilot_display_public_fields(uuid,jsonb,integer) to authenticated;
alter function public.get_pilot_display_settings(text) rename to display_settings_before_72;revoke all on function public.display_settings_before_72(text) from public,anon,authenticated;
create function public.get_pilot_display_settings(device_token text) returns jsonb language plpgsql security definer set search_path='' as $$declare room uuid:=pilot_private.require_display(device_token);begin return public.display_settings_before_72(device_token)||jsonb_build_object('enabled_modules',(select enabled_modules from public.pilot_classes where id=room));end $$;
revoke all on function public.get_pilot_display_settings(text) from public,anon,authenticated;grant execute on function public.get_pilot_display_settings(text) to anon,authenticated;
alter function public.get_pilot_display_points(text) rename to display_points_before_72;revoke all on function public.display_points_before_72(text) from public,anon,authenticated;
create function public.get_pilot_display_points(device_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare room uuid:=pilot_private.require_display(device_token);data jsonb;settings jsonb;showcoins boolean;showlevels boolean;begin
 select public_fields into settings from public.pilot_display_settings where class_id=room;showcoins:=coalesce((settings->>'coins')::boolean,true);showlevels:=coalesce((settings->>'levels')::boolean,true);data:=public.display_points_before_72(device_token);
 return data||jsonb_build_object('show_coins',showcoins,'show_levels',showlevels,'students',coalesce((select jsonb_agg(s||jsonb_build_object('coin_net',case when showcoins then s->'coin_net' else '0'::jsonb end,'xp_total',case when showlevels then s->'xp_total' else '0'::jsonb end) order by (s->>'seat')::integer) from jsonb_array_elements(data->'students')s),'[]'::jsonb));end $$;
alter function public.get_pilot_display_debts(text) rename to display_debts_before_72;revoke all on function public.display_debts_before_72(text) from public,anon,authenticated;
create function public.get_pilot_display_debts(device_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare room uuid:=pilot_private.require_display(device_token);data jsonb;shownames boolean;begin
 select coalesce((public_fields->>'debt_names')::boolean,true) into shownames from public.pilot_display_settings where class_id=room;data:=public.display_debts_before_72(device_token);if shownames is distinct from false then return data;end if;
 return data||jsonb_build_object('students',coalesce((select jsonb_agg(s||jsonb_build_object('name','同學') order by (s->>'seat')::integer) from jsonb_array_elements(data->'students')s),'[]'::jsonb));end $$;
revoke all on function public.get_pilot_display_points(text),public.get_pilot_display_debts(text) from public,anon,authenticated;grant execute on function public.get_pilot_display_points(text),public.get_pilot_display_debts(text) to anon,authenticated;
do $$declare fn text;s text;begin foreach fn in array array['public.export_pilot_class(uuid)','pilot_private.backup_class_export(uuid)'] loop s:=pg_get_functiondef(fn::regprocedure);s:=regexp_replace(s,$n$''schema_revision'',\s*[0-9]+$n$,$n$''schema_revision'',72$n$);execute s;end loop;end $$;
commit;
