-- Student learning remains teacher-checked. Lunch corrections reuse transactional rewards.
begin;
revoke execute on function public.complete_pilot_display_learning(text,uuid,text,uuid,integer,text,date,uuid) from public,anon,authenticated;
do $$
declare definition text;needle text:='class_id=classroom and student_id=selected_student';
begin
 definition:=pg_get_functiondef('public.get_pilot_display_backpack(text,uuid,integer)'::regprocedure);
 if (length(definition)-length(replace(definition,needle,'')))/length(needle)<>2 then raise exception 'Unexpected backpack query';end if;
 execute replace(definition,needle,needle||' and status in (''available'',''requested'')');
end $$;
-- Private transport receipts are not classroom business data; erased with the class.
create table pilot_private.display_lunch_receipts(
 class_id uuid not null references public.pilot_classes(id) on delete cascade,request_id uuid not null,
 student_id uuid not null,device_id uuid not null,day date not null,task_key text not null,
 desired boolean not null,expected boolean not null,primary key(class_id,request_id)
);
alter table pilot_private.display_lunch_receipts enable row level security;
revoke all on pilot_private.display_lunch_receipts from public,anon,authenticated;
create function public.set_pilot_display_lunch_task(device_token text,target_student uuid,routine_key text,completed boolean,expected_completed boolean,request_key uuid) returns void
language plpgsql security definer set search_path='' as $$
declare classroom uuid:=pilot_private.require_display(device_token);today date:=pilot_private.display_today();term uuid;device uuid;done boolean;prior pilot_private.display_lunch_receipts%rowtype;
begin
 perform 1 from public.pilot_classes where id=classroom and deleted_at is null and 'routines'=any(enabled_modules) for update;
 if not found then raise exception 'Display routine access denied' using errcode='42501';end if;
 perform pilot_private.require_display(device_token);
 if request_key is null or completed is null or expected_completed is null or routine_key is null or routine_key not in ('lunch_brushing','noon_cleaning') then raise exception 'Invalid lunch task' using errcode='23514';end if;
 if not exists(select 1 from public.pilot_students where class_id=classroom and id=target_student and deleted_at is null) then raise exception 'Display student access denied' using errcode='42501';end if;
 select id into device from public.pilot_display_devices where class_id=classroom and token_hash=encode(sha256(convert_to(device_token,'UTF8')),'hex');
 select * into prior from pilot_private.display_lunch_receipts where class_id=classroom and request_id=request_key;
 if found then
  if prior.student_id<>target_student or prior.device_id<>device or prior.day<>today or prior.task_key<>routine_key or prior.desired<>completed or prior.expected<>expected_completed then raise exception 'Lunch request conflict' using errcode='23514';end if;
  return;
 end if;
 if exists(select 1 from public.pilot_attendance where class_id=classroom and student_id=target_student and day=today and absent) then raise exception 'Student is absent' using errcode='23514';end if;
 select id into term from public.pilot_terms where class_id=classroom and active;
 if term is null or not pilot_private.is_school_day(term,today) then raise exception 'School day required' using errcode='23514';end if;
 select r.completed into done from public.pilot_routine_checks r where r.class_id=classroom and r.term_id=term and r.student_id=target_student and r.day=today and r.task_key=routine_key;
 done:=coalesce(done,false);
 if done<>expected_completed then raise exception 'Lunch task changed; reload' using errcode='40001';end if;
 if done<>completed then
  insert into pilot_private.display_operation_context values(pg_backend_pid(),txid_current(),classroom,target_student,device,today,routine_key,'pilot_routine_checks');
  insert into public.pilot_routine_checks(class_id,term_id,student_id,day,task_key,completed,completed_at)
  values(classroom,term,target_student,today,routine_key,completed,case when completed then now() else null end)
  on conflict(term_id,student_id,day,task_key) do update set completed=excluded.completed,completed_at=excluded.completed_at,updated_at=now();
  delete from pilot_private.display_operation_context where backend=pg_backend_pid() and transaction_id=txid_current();
 end if;
 insert into pilot_private.display_lunch_receipts values(classroom,request_key,target_student,device,today,routine_key,completed,expected_completed);
end $$;
revoke all on function public.set_pilot_display_lunch_task(text,uuid,text,boolean,boolean,uuid) from public,anon,authenticated;
grant execute on function public.set_pilot_display_lunch_task(text,uuid,text,boolean,boolean,uuid) to anon,authenticated;
-- Undo automatic cover settlement but retain the same helper's claim.
-- Reconcile against actual posted deltas, including zero-floor reversals, to prevent coin farming.
create or replace function pilot_private.duty_noon_completed() returns trigger language plpgsql security definer set search_path='' as $$
declare c public.pilot_duty_covers%rowtype;teacher uuid;amount integer;entry uuid;key uuid;
begin
 if new.task_key<>'noon_cleaning' or new.day<>pilot_private.display_today() then return new;end if;
 if new.completed then
  perform pilot_private.reconcile_duty(new.class_id);perform pilot_private.settle_duty(new.class_id);
 elsif TG_OP='UPDATE' and old.completed and exists(select 1 from public.pilot_duty_automation where class_id=new.class_id and enabled) then
  teacher:=pilot_private.routine_actor(new.class_id,new.student_id,new.day,new.task_key,TG_TABLE_NAME);
  for c in select * from public.pilot_duty_covers where class_id=new.class_id and day=new.day and helper_student_id=new.student_id and status='approved' for update loop
   key:=gen_random_uuid();entry:=null;
   if c.source='repayment' then
    update public.pilot_duty_makeups set status='pending',version=version+1,note='中午打掃取消，保留代班',updated_at=now() where id=c.repayment_makeup_id and status='completed';
   else
    select coalesce(sum(l.coin_delta),0)::integer into amount from public.pilot_duty_cover_events e join public.pilot_reward_ledger l on l.class_id=e.class_id and l.request_id=e.request_id where e.cover_id=c.id;
    if amount<>0 then
     insert into public.pilot_reward_ledger(class_id,student_id,request_id,coin_delta,xp_delta,reason,actor_id,actor_kind,device_id)
     values(c.class_id,c.helper_student_id,key,-amount,0,'取消中午打掃，回沖代班獎勵 '||c.day,teacher,case when pilot_private.operation_device() is null then 'teacher' else 'device' end,pilot_private.operation_device()) returning id into entry;
     update public.pilot_reward_balances set coin_net=coin_net-amount where class_id=c.class_id and student_id=c.helper_student_id;
    end if;
   end if;
   update public.pilot_duty_makeups set status='cancelled',version=version+1,updated_at=now() where cover_id=c.id and status in ('pending','scheduled');
   update public.pilot_duty_covers set status='claimed',version=version+1,reversal_id=entry,updated_at=now() where id=c.id;
   insert into public.pilot_duty_cover_events(class_id,cover_id,request_id,action,version,actor_id,device_id) values(c.class_id,c.id,key,'cancel',c.version+1,teacher,pilot_private.operation_device());
  end loop;
 end if;return new;
end $$;
do $$
declare definition text;needle text;
begin
 definition:=pg_get_functiondef('pilot_private.settle_duty(uuid)'::regprocedure);
 needle:='key:=gen_random_uuid();entry:=null;';
 if position(needle in definition)=0 then raise exception 'Unexpected cover settlement';end if;
 -- c.coins is the snapshotted promise. Only restore the amount actually recaptured.
 definition:=replace(definition,needle,needle||$body$
  select greatest(0,c.coins-coalesce(sum(l.coin_delta),0))::integer into c.coins from public.pilot_duty_cover_events e join public.pilot_reward_ledger l on l.class_id=e.class_id and l.request_id=e.request_id where e.cover_id=c.id;
 $body$);
 execute definition;
 definition:=pg_get_functiondef('pilot_private.sync_duty_makeups()'::regprocedure);
 needle:='if new.status=''approved'' then';
 if position(needle in definition)=0 then raise exception 'Unexpected makeup sync';end if;
 execute replace(definition,needle,needle||$body$
  update public.pilot_duty_makeups set status='pending',version=version+1,updated_at=now() where cover_id=new.id and status='cancelled';
 $body$);
end $$;
notify pgrst,'reload schema';
commit;
