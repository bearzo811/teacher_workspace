-- Coins are spendable balances, never debt. History remains append-only.
begin;
lock table public.pilot_reward_balances, public.pilot_reward_ledger in access exclusive mode;
alter table public.pilot_reward_ledger add column requested_coin_delta integer check(requested_coin_delta between -10000 and 10000);
do $$
declare constraint_name text;
begin
 select conname into strict constraint_name from pg_constraint where conrelid='public.pilot_reward_ledger'::regclass and contype='c' and pg_get_constraintdef(oid) like '%coin_delta <> 0%xp_delta <> 0%';
 execute format('alter table public.pilot_reward_ledger drop constraint %I',constraint_name);
end $$;
alter table public.pilot_reward_ledger add constraint pilot_reward_ledger_actual_or_requested check(coin_delta<>0 or xp_delta<>0 or coalesce(requested_coin_delta,0)<>0);
-- Include paused classes and removed students. Do not enable any feature switch.
do $$
declare debt record; credit integer; remaining bigint;
begin
 for debt in select b.*,c.owner_id from public.pilot_reward_balances b join public.pilot_classes c on c.id=b.class_id where b.coin_net<0 for update of b loop
  remaining:=-debt.coin_net;
  while remaining>0 loop
   credit:=least(remaining,10000)::integer;
   insert into public.pilot_reward_ledger(class_id,student_id,request_id,coin_delta,requested_coin_delta,xp_delta,reason,actor_id)
   values(debt.class_id,debt.student_id,gen_random_uuid(),credit,credit,0,'取消金幣負債：負餘額歸零',debt.owner_id);
   remaining:=remaining-credit;
  end loop;
  update public.pilot_reward_balances set coin_net=0 where class_id=debt.class_id and student_id=debt.student_id;
 end loop;
end $$;
alter table public.pilot_reward_balances add constraint pilot_reward_balances_nonnegative check(coin_net>=0);
create function pilot_private.limit_coin_ledger() returns trigger language plpgsql security definer set search_path='' as $$
declare balance bigint;
begin
 perform 1 from public.pilot_classes where id=new.class_id for update;
 insert into public.pilot_reward_balances(class_id,student_id) values(new.class_id,new.student_id) on conflict do nothing;
 select coin_net into balance from public.pilot_reward_balances where class_id=new.class_id and student_id=new.student_id for update;
 new.requested_coin_delta:=new.coin_delta;
 new.coin_delta:=greatest(new.coin_delta,-balance)::integer;
 return new;
end $$;
create function pilot_private.limit_coin_balance() returns trigger language plpgsql security definer set search_path='' as $$
begin new.coin_net:=greatest(0,new.coin_net);return new;end $$;
create trigger pilot_coin_ledger_floor before insert on public.pilot_reward_ledger for each row execute function pilot_private.limit_coin_ledger();
create trigger pilot_coin_balance_floor before insert or update on public.pilot_reward_balances for each row execute function pilot_private.limit_coin_balance();
revoke all on function pilot_private.limit_coin_ledger(),pilot_private.limit_coin_balance() from public,anon,authenticated;
-- Preserve current function identities, ACLs and tenant guards; fail on unexpected definitions.
do $patch$
declare definition text; needle text; replacement text;
begin
 definition:=pg_get_functiondef('public.adjust_pilot_rewards(uuid,uuid,uuid,integer,integer,text)'::regprocedure);
 needle:='previous.coin_delta<>coins';
 if position(needle in definition)=0 then raise exception 'Unexpected adjustment definition';end if;
 execute replace(definition,needle,'coalesce(previous.requested_coin_delta,previous.coin_delta)<>coins');
 definition:=pg_get_functiondef('pilot_private.apply_routine_reward()'::regprocedure);
 needle:='if coins_delta<>0 or xp_delta<>0 then';
 replacement:=$body$coins_delta:=(case when new.completed then effect.coins else 0 end)-coalesce((select sum(l.coin_delta) from public.pilot_routine_reward_entries e join public.pilot_reward_ledger l on l.id=e.ledger_id and l.class_id=e.class_id and l.student_id=e.student_id where e.class_id=new.class_id and e.student_id=new.student_id and e.day=new.day and e.task_key=new.task_key),0)::integer;
 if coins_delta<>0 or xp_delta<>0 then$body$;
 if position(needle in definition)=0 then raise exception 'Unexpected routine reward definition';end if;
 execute replace(definition,needle,replacement);
 definition:=pg_get_functiondef('pilot_private.apply_reading_reward()'::regprocedure);
 needle:='if coins_delta<>0 then';
 replacement:=$body$coins_delta:=(case when completed then effect.coins else 0 end)-coalesce((select sum(l.coin_delta) from public.pilot_reading_reward_entries e join public.pilot_reward_ledger l on l.id=e.ledger_id and l.class_id=e.class_id and l.student_id=e.student_id where e.class_id=new.class_id and e.student_id=new.student_id and e.term_id=new.term_id and e.kind=new.kind and e.month=new.month),0)::integer;
 if coins_delta<>0 then$body$;
 if position(needle in definition)=0 then raise exception 'Unexpected reading reward definition';end if;
 execute replace(definition,needle,replacement);
 definition:=pg_get_functiondef('pilot_private.apply_passport_reward()'::regprocedure);
 needle:='if coins_delta<>0 then';
 replacement:=$body$coins_delta:=(case when new.completed then amount else 0 end)-coalesce((select sum(l.coin_delta) from public.pilot_passport_reward_entries e join public.pilot_reward_ledger l on l.id=e.ledger_id and l.class_id=e.class_id and l.student_id=e.student_id where e.class_id=new.class_id and e.student_id=new.student_id and e.passport_id=new.passport_id and e.week=new.week),0)::integer;
 if coins_delta<>0 then$body$;
 if position(needle in definition)=0 then raise exception 'Unexpected passport reward definition';end if;
 execute replace(definition,needle,replacement);
 definition:=pg_get_functiondef('pilot_private.apply_homework_reward()'::regprocedure);
 needle:='if delta<>0 then';
 replacement:=$body$delta:=(case when done then amount else 0 end)-coalesce((select sum(l.coin_delta) from public.pilot_homework_reward_entries e join public.pilot_reward_ledger l on l.id=e.ledger_id and l.class_id=e.class_id and l.student_id=e.student_id where e.class_id=new.class_id and e.student_id=new.student_id and e.assignment_id=new.assignment_id),0)::integer;
 if delta<>0 then$body$;
 if position(needle in definition)=0 then raise exception 'Unexpected homework reward definition';end if;
 execute replace(definition,needle,replacement);
 -- The new ledger column/zero-charge receipts require revision 49 on restore.
 needle:=$needle$''schema_revision'',44$needle$;
 replacement:=$needle$''schema_revision'',49$needle$;
 definition:=pg_get_functiondef('public.export_pilot_class(uuid)'::regprocedure);
 if position(needle in definition)=0 then raise exception 'Unexpected export revision';end if;
 execute replace(definition,needle,replacement);
 definition:=pg_get_functiondef('pilot_private.backup_class_export(uuid)'::regprocedure);
 if position(needle in definition)=0 then raise exception 'Unexpected backup revision';end if;
 execute replace(definition,needle,replacement);
end $patch$;
commit;
