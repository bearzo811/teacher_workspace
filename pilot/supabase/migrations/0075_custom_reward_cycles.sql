-- A completion reward is a cycle, not a charge on every incomplete-state edit.
begin;
alter table public.pilot_custom_checks add column reward_active boolean not null default false;
update public.pilot_custom_checks set reward_active=(status='done' and reward_amount is not null);
do $$declare s text;oldbody text:=$old$amount:=prior.reward_amount;if amount is null and new_status='done' and day=pilot_private.reward_today() and exists(select 1 from public.pilot_classes where id=room and 'rewards'=any(enabled_modules)) then amount:=t.coins;end if;
 delta:=(case when new_status='done' then coalesce(amount,0) else 0 end)-coalesce(prior.coin_net,0);actual:=0;$old$;
newbody text:=$new$amount:=prior.reward_amount;delta:=0;actual:=0;
 if new_status='done' and day=pilot_private.reward_today() and exists(select 1 from public.pilot_classes where id=room and 'rewards'=any(enabled_modules)) then
  awarding:=true;amount:=coalesce(amount,t.coins);delta:=amount-coalesce(prior.coin_net,0);
 elsif new_status<>'done' and coalesce(prior.reward_active,false) then delta:=-coalesce(prior.coin_net,0);
 end if;$new$;
begin
 s:=pg_get_functiondef('pilot_private.set_custom_check(uuid,uuid,uuid,date,text,integer,uuid,uuid)'::regprocedure);
 if position(oldbody in s)=0 or position('actual integer;begin' in s)=0 or position('reward_amount,coin_net)' in s)=0 or position('coalesce(prior.coin_net,0)+actual)' in s)=0 or position('coin_net=excluded.coin_net,updated_at' in s)=0 then raise exception 'Unexpected custom reward definition';end if;
 s:=replace(s,oldbody,newbody);s:=replace(s,'actual integer;begin','actual integer;awarding boolean:=false;begin');s:=replace(s,'reward_amount,coin_net)','reward_amount,coin_net,reward_active)');s:=replace(s,'coalesce(prior.coin_net,0)+actual)','coalesce(prior.coin_net,0)+actual,awarding)');s:=replace(s,'coin_net=excluded.coin_net,updated_at','coin_net=excluded.coin_net,reward_active=excluded.reward_active,updated_at');execute s;
end $$;
do $$declare fn text;s text;begin foreach fn in array array['public.export_pilot_class(uuid)','pilot_private.backup_class_export(uuid)'] loop s:=pg_get_functiondef(fn::regprocedure);s:=regexp_replace(s,$n$''schema_revision'',\s*[0-9]+$n$,$n$''schema_revision'',75$n$);execute s;end loop;end $$;
commit;
