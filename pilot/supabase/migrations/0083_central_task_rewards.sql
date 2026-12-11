-- Retire the per-source override; existing award receipts stay unchanged.
begin;
create or replace function pilot_private.registered_reward(room uuid,term uuid,source text,key text,fallback integer) returns integer language sql stable security definer set search_path='' as $$select fallback$$;
revoke all on function pilot_private.registered_reward(uuid,uuid,text,text,integer) from public,anon,authenticated;
do $$declare s text;before_count bigint:=(select count(*) from public.pilot_reward_ledger);begin
 s:=pg_get_functiondef('public.save_pilot_registered_task(uuid,uuid,jsonb,integer,boolean)'::regprocedure);
 if position('use_fixed_reward' in s)=0 then raise exception 'Unexpected settings function';end if;
 s:=replace(s,'begin', 'begin use_fixed_reward:=false;');if position('begin use_fixed_reward:=false;' in s)=0 then raise exception 'Missing override retirement';end if;execute s;
 update public.pilot_custom_tasks set source_reward_override=false,version=version+1,updated_at=now() where source_type is not null and source_reward_override;
 if before_count<>(select count(*) from public.pilot_reward_ledger) then raise exception 'No historical rewards may change';end if;
end $$;
do $$declare fn text;s text;begin foreach fn in array array['public.export_pilot_class(uuid)','pilot_private.backup_class_export(uuid)'] loop s:=pg_get_functiondef(fn::regprocedure);s:=regexp_replace(s,$n$''schema_revision'',\s*[0-9]+$n$,$n$''schema_revision'',83$n$);execute s;end loop;end $$;
notify pgrst,'reload schema';
commit;
