-- Passive cloud reconciliation. No balance/ledger writes or automatic refunds.
begin;
create function pilot_private.audit_now() returns timestamptz language sql stable set search_path='' as $$select now()$$;
create table pilot_private.settlement_audits(
 class_id uuid not null references public.pilot_classes(id) on delete cascade,
 day date not null,checked_at timestamptz not null default now(),
 status text not null check(status in ('passed','attention','failed')),
 attempts integer not null default 1,report jsonb not null,
 primary key(class_id,day)
);
alter table pilot_private.settlement_audits enable row level security;
revoke all on pilot_private.settlement_audits from public,anon,authenticated;
create function pilot_private.audit_settlement_class(room uuid,target_day date) returns jsonb
language plpgsql security definer set search_path='' as $$
declare classroom public.pilot_classes%rowtype;source text;setting record;run record;
 failures jsonb:='{}';summary jsonb:='{}';n bigint;entry_total bigint;actual bigint;requested bigint;result jsonb;
begin
 -- Use the same class lock as all reward writers: balances and receipts share a snapshot.
 select * into classroom from public.pilot_classes where id=room for update;
 if not found or target_day is null or target_day>=timezone('Asia/Taipei',pilot_private.audit_now())::date then raise exception 'Invalid audit target' using errcode='23514';end if;
 foreach source in array array['passport','homework'] loop
  execute format('select enabled,enabled_on from public.pilot_%I_overdue_settings where class_id=$1',source) into setting using room;
  -- Existing receipts are checked even after a switch/module is turned off.
  execute format('select status,entry_count from public.pilot_%I_overdue_runs where class_id=$1 and day=$2',source) into run using room,target_day;
  if setting.enabled is true and setting.enabled_on<=target_day and classroom.deleted_at is null
   and 'rewards'=any(classroom.enabled_modules) and source=any(classroom.enabled_modules)
   and exists(select 1 from public.pilot_teachers where id=classroom.owner_id and active)
   and run.status is distinct from 'success' then failures:=failures||jsonb_build_object(source||'_settlement_missing_or_failed',1);end if;
  execute format('select count(*),coalesce(sum(l.coin_delta),0),coalesce(sum(coalesce(l.requested_coin_delta,l.coin_delta)),0) from public.pilot_%I_overdue_entries e join public.pilot_reward_ledger l on l.id=e.ledger_id and l.class_id=e.class_id and l.student_id=e.student_id where e.class_id=$1 and e.%I=$2',source,case source when 'passport' then 'day' else 'due_day' end)
   into entry_total,actual,requested using room,target_day;
  summary:=summary||jsonb_build_object(source,jsonb_build_object('entries',entry_total,'actual_coins',actual,'requested_coins',requested,'run_status',run.status));
  if run.status='success' and run.entry_count<>entry_total then failures:=failures||jsonb_build_object(source||'_receipt_count',1);end if;
  execute format('select count(*) from public.pilot_%I_overdue_entries e join public.pilot_reward_ledger l on l.id=e.ledger_id where e.class_id=$1 and e.%I=$2 and (l.xp_delta<>0 or l.coin_delta>0 or coalesce(l.requested_coin_delta,l.coin_delta)>0 or l.coin_delta<coalesce(l.requested_coin_delta,l.coin_delta))',source,case source when 'passport' then 'day' else 'due_day' end) into n using room,target_day;
  if n>0 then failures:=failures||jsonb_build_object(source||'_invalid_debit',n);end if;
  execute format('select count(*) from public.pilot_%I_overdue_entries e where e.class_id=$1 and e.%I=$2 and exists(select 1 from public.pilot_attendance a where a.class_id=e.class_id and a.student_id=e.student_id and a.day=$2 and a.absent)',source,case source when 'passport' then 'day' else 'due_day' end) into n using room,target_day;
  if n>0 then failures:=failures||jsonb_build_object(source||'_absent_receipt',n);end if;
 end loop;
 -- Use each receipt''s own term, not whichever term is active at audit time.
 select count(*) into n from public.pilot_passport_overdue_entries e join public.pilot_passports p on p.class_id=e.class_id and p.id=e.passport_id
 where e.class_id=room and e.day=target_day and not pilot_private.is_school_day(p.term_id,target_day);
 if n>0 then failures:=failures||jsonb_build_object('passport_holiday_receipt',n);end if;
 select count(*) into n from public.pilot_homework_overdue_entries e join public.pilot_assignments a on a.class_id=e.class_id and a.id=e.assignment_id
 where e.class_id=room and e.due_day=target_day and (not pilot_private.is_school_day(a.term_id,target_day)
 or pilot_private.homework_due(room,a.id,e.student_id,a.due_day,(target_day+1)::timestamp at time zone 'Asia/Taipei') is distinct from target_day
 or coalesce((select h.status from public.pilot_homework_check_history h where h.class_id=room and h.student_id=e.student_id and h.assignment_id=a.id and h.happened_at<(target_day+1)::timestamp at time zone 'Asia/Taipei' order by h.happened_at desc,h.id desc limit 1),'missing')<>'missing');
 if n>0 then failures:=failures||jsonb_build_object('homework_ineligible_receipt',n);end if;
 select count(*) into n from public.pilot_passport_overdue_entries e join public.pilot_passports p on p.class_id=e.class_id and p.id=e.passport_id join public.pilot_terms t on t.id=p.term_id
 where e.class_id=room and e.day=target_day and (pilot_private.periodic_due(room,t.id,'passport',p.id::text,date_trunc('week',t.start_date)::date+(e.week-1)*7) is null
 or pilot_private.periodic_due(room,t.id,'passport',p.id::text,date_trunc('week',t.start_date)::date+(e.week-1)*7)>=target_day
 or coalesce((select h.completed from public.pilot_passport_check_history h where h.class_id=room and h.student_id=e.student_id and h.passport_id=e.passport_id and h.week=e.week and h.happened_at<(target_day+1)::timestamp at time zone 'Asia/Taipei' order by h.happened_at desc,h.id desc limit 1),false));
 if n>0 then failures:=failures||jsonb_build_object('passport_ineligible_receipt',n);end if;
 -- PK/unique constraints enforce source idempotency; independently check semantic keys.
 select count(*) into n from (
 select student_id,passport_id,week,day from public.pilot_passport_overdue_entries where class_id=room and day=target_day group by student_id,passport_id,week,day having count(*)>1
 ) duplicates;
 if n>0 then failures:=failures||jsonb_build_object('passport_duplicate',n);end if;
 select count(*) into n from (select student_id,assignment_id from public.pilot_homework_overdue_entries where class_id=room group by student_id,assignment_id having count(*)>1) duplicates;
 if n>0 then failures:=failures||jsonb_build_object('homework_duplicate',n);end if;
 -- All-time actual deltas include later awards, purchases, reversals and removed students.
 select count(*) into n from (
 select s.id,coalesce(b.coin_net,0) coins,coalesce(b.xp_total,0) xp,coalesce(sum(l.coin_delta),0) ledger_coins,coalesce(sum(l.xp_delta),0) ledger_xp
 from public.pilot_students s left join public.pilot_reward_balances b on b.class_id=s.class_id and b.student_id=s.id
 left join public.pilot_reward_ledger l on l.class_id=s.class_id and l.student_id=s.id
 where s.class_id=room group by s.id,b.coin_net,b.xp_total
 ) totals where coins<0 or coins<>ledger_coins or xp<>ledger_xp;
 if n>0 then failures:=failures||jsonb_build_object('balance_mismatch_or_negative',n);end if;
 result:=jsonb_build_object('sources',summary,'issues',failures,'basis','current attendance/calendar; checks and exceptions at day cutoff; actual ledger totals at checked_at');
 insert into pilot_private.settlement_audits(class_id,day,status,report) values(room,target_day,case when failures='{}'::jsonb then 'passed' else 'attention' end,result)
 on conflict(class_id,day) do update set checked_at=now(),status=excluded.status,report=excluded.report,attempts=settlement_audits.attempts+1;
 return result;
end $$;
create function pilot_private.run_settlement_audit() returns integer language plpgsql security definer set search_path='' as $$
declare target record;n integer:=0;audit_day date:=timezone('Asia/Taipei',pilot_private.audit_now())::date-1;
begin
 for target in select distinct class_id from (
 select class_id from public.pilot_passport_overdue_settings where enabled and enabled_on<=audit_day
 union select class_id from public.pilot_homework_overdue_settings where enabled and enabled_on<=audit_day
 union select class_id from public.pilot_passport_overdue_runs where day=audit_day
 union select class_id from public.pilot_homework_overdue_runs where day=audit_day
 ) rooms order by class_id loop
  begin
   perform pilot_private.audit_settlement_class(target.class_id,audit_day);
  exception when others then
   insert into pilot_private.settlement_audits(class_id,day,status,report) values(target.class_id,audit_day,'failed',jsonb_build_object('error_code',SQLSTATE))
   on conflict(class_id,day) do update set checked_at=now(),status='failed',report=excluded.report,attempts=settlement_audits.attempts+1;
  end;
  n:=n+1;
 end loop;
 return n;
end $$;
revoke all on function pilot_private.audit_now(),pilot_private.audit_settlement_class(uuid,date),pilot_private.run_settlement_audit() from public,anon,authenticated;
commit;
