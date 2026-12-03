-- Opt-in automation. No existing class is enabled by installation.
begin;
create table public.pilot_duty_automation(class_id uuid primary key references public.pilot_classes(id) on delete cascade,enabled boolean not null default false,updated_at timestamptz not null default now());
alter table public.pilot_duty_automation enable row level security;
revoke all on public.pilot_duty_automation from public,anon,authenticated;
grant select on public.pilot_duty_automation to authenticated;
create policy duty_auto_owner on public.pilot_duty_automation for select to authenticated using(exists(select 1 from public.pilot_classes c where c.id=class_id));
alter table public.pilot_duty_covers alter column device_id drop not null;
alter table public.pilot_duty_covers add column source text not null default 'volunteer' check(source in ('volunteer','repayment'));
alter table public.pilot_duty_covers add column repayment_makeup_id uuid;
alter table public.pilot_duty_covers add foreign key(class_id,repayment_makeup_id) references public.pilot_duty_makeups(class_id,id) on delete cascade;
alter table public.pilot_duty_covers add constraint repayment_source check((source='repayment')=(repayment_makeup_id is not null));
drop index public.pilot_one_active_cover;
create index pilot_active_cover_absence on public.pilot_duty_covers(class_id,day,absent_student_id) where status<>'cancelled';
create unique index pilot_active_repayment_debt on public.pilot_duty_covers(repayment_makeup_id) where status<>'cancelled';

create function pilot_private.reconcile_duty(classroom uuid) returns void language plpgsql security definer set search_path='' as $$
declare today date:=pilot_private.display_today();term uuid;selected_revision integer;work record;debt record;cover uuid;teacher uuid;
begin
 select c.owner_id into teacher from public.pilot_classes c join public.pilot_duty_automation s on s.class_id=c.id and s.enabled where c.id=classroom and c.deleted_at is null and 'duty'=any(c.enabled_modules) for update of c;
 if not found then return;end if;
 select id into term from public.pilot_terms where class_id=classroom and active;
 if term is null or not pilot_private.is_school_day(term,today) then return;end if;
 select max(p.revision) into selected_revision from public.pilot_duty_plans p where class_id=classroom and term_id=term and effective_from<=today;
 -- Release uncompleted automatic matches when attendance or the published plan changed.
 with changed as (update public.pilot_duty_covers c set status='cancelled',version=c.version+1,updated_at=now() where c.class_id=classroom and c.day=today and c.status='claimed' and (
 not exists(select 1 from public.pilot_attendance a where a.class_id=classroom and a.day=today and a.student_id=c.absent_student_id and a.absent)
 or exists(select 1 from public.pilot_attendance a where a.class_id=classroom and a.day=today and a.student_id=c.helper_student_id and a.absent)
 or (c.source='repayment' and not exists(select 1 from public.pilot_duty_makeups m where m.id=c.repayment_makeup_id and m.status='pending'))
 or not exists(select 1 from public.pilot_students s where s.id=c.helper_student_id and s.class_id=classroom and s.deleted_at is null)
 or not exists(select 1 from public.pilot_duty_cover_jobs l join public.pilot_duty_assignments a on a.id=l.assignment_id join public.pilot_duty_plans p on p.id=a.plan_id where l.cover_id=c.id and p.term_id=term and p.revision=selected_revision)) returning c.id,c.version)
 insert into public.pilot_duty_cover_events(class_id,cover_id,request_id,action,version) select classroom,id,gen_random_uuid(),'cancel',version from changed;
 for work in select a.* from public.pilot_duty_assignments a join public.pilot_duty_plans p on p.id=a.plan_id join public.pilot_attendance absent on absent.class_id=classroom and absent.student_id=a.student_id and absent.day=today and absent.absent
 where a.class_id=classroom and a.day=today and p.term_id=term and p.revision=selected_revision and not exists(select 1 from public.pilot_duty_cover_jobs l join public.pilot_duty_covers c on c.id=l.cover_id where l.assignment_id=a.id and c.status<>'cancelled') order by a.job_id,a.slot
 loop
  select m.*,c.absent_student_id candidate into debt from public.pilot_duty_makeups m join public.pilot_duty_covers c on c.id=m.cover_id join public.pilot_students s on s.id=c.absent_student_id and s.deleted_at is null
  where m.class_id=classroom and m.status='pending' and c.status='approved' and c.absent_student_id<>work.student_id
  and not exists(select 1 from public.pilot_attendance att where att.class_id=classroom and att.student_id=c.absent_student_id and att.day=today and att.absent)
  and not exists(select 1 from public.pilot_duty_covers busy where busy.class_id=classroom and busy.day=today and busy.helper_student_id=c.absent_student_id and busy.status<>'cancelled')
  and not exists(select 1 from public.pilot_duty_covers reserved where reserved.repayment_makeup_id=m.id and reserved.status<>'cancelled')
  order by m.created_at,m.id limit 1;
  if found then
   insert into public.pilot_duty_covers(class_id,term_id,day,absent_student_id,helper_student_id,device_id,coins,request_id,source,repayment_makeup_id)
   values(classroom,term,today,work.student_id,debt.candidate,null,0,gen_random_uuid(),'repayment',debt.id) returning id into cover;
   insert into public.pilot_duty_cover_jobs values(classroom,cover,work.id);
   insert into public.pilot_duty_cover_events(class_id,cover_id,request_id,action,version,actor_id) values(classroom,cover,gen_random_uuid(),'claim',1,teacher);
  end if;
 end loop;
end $$;

create or replace function pilot_private.sync_duty_makeups() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.source='repayment' and new.status='cancelled' and old.status='approved' then
  update public.pilot_duty_makeups set status='pending',version=version+1,note='自動補做已撤回',updated_at=now() where id=new.repayment_makeup_id and status='completed';
 end if;
 if new.status='approved' then
  insert into public.pilot_duty_makeups(class_id,cover_id,source_assignment_id) select new.class_id,new.id,j.assignment_id from public.pilot_duty_cover_jobs j where j.cover_id=new.id on conflict do nothing;
 elsif new.status='cancelled' then
  update public.pilot_duty_makeups set status='cancelled',version=version+1,updated_at=now() where cover_id=new.id and status in ('pending','scheduled');
 end if;return new;
end $$;

create function pilot_private.settle_duty(classroom uuid) returns void language plpgsql security definer set search_path='' as $$
declare today date:=pilot_private.display_today();room public.pilot_classes%rowtype;c public.pilot_duty_covers%rowtype;entry uuid;key uuid;debt public.pilot_duty_makeups%rowtype;
begin
 select * into room from public.pilot_classes where id=classroom and deleted_at is null and 'duty'=any(enabled_modules) for update;
 if not found or not exists(select 1 from public.pilot_duty_automation where class_id=classroom and enabled) then return;end if;
 for c in select cover.* from public.pilot_duty_covers cover join public.pilot_routine_checks r on r.class_id=classroom and r.student_id=cover.helper_student_id and r.day=today and r.task_key='noon_cleaning' and r.completed
 where cover.class_id=classroom and cover.day=today and cover.status='claimed'
 and not exists(select 1 from public.pilot_attendance a where a.class_id=classroom and a.day=today and a.student_id=cover.helper_student_id and a.absent)
 and exists(select 1 from public.pilot_students s where s.class_id=classroom and s.id=cover.helper_student_id and s.deleted_at is null)
 order by cover.created_at,cover.id for update of cover
 loop
  key:=gen_random_uuid();entry:=null;
  if c.source='repayment' then
   select * into debt from public.pilot_duty_makeups where id=c.repayment_makeup_id and status='pending' for update;
   if not found then continue;end if;
   update public.pilot_duty_makeups set status='completed',version=version+1,note='中午打掃完成，自動抵一項工作',updated_at=now() where id=debt.id;
   insert into public.pilot_duty_makeup_events(class_id,makeup_id,actor_id,request_id,action,version,note) values(classroom,debt.id,room.owner_id,key,'complete',debt.version+1,'自動補做完成');
  elsif c.coins>0 then
   if not ('rewards'=any(room.enabled_modules)) then continue;end if;
   insert into public.pilot_reward_ledger(class_id,student_id,request_id,coin_delta,xp_delta,reason,actor_id) values(classroom,c.helper_student_id,key,c.coins,0,'中午打掃完成，自願代班獎勵 '||today::text,room.owner_id) returning id into entry;
   insert into public.pilot_reward_balances(class_id,student_id) values(classroom,c.helper_student_id) on conflict do nothing;
   update public.pilot_reward_balances set coin_net=coin_net+c.coins where class_id=classroom and student_id=c.helper_student_id;
  end if;
  update public.pilot_duty_covers set status='approved',version=version+1,award_id=entry,updated_at=now() where id=c.id;
  insert into public.pilot_duty_cover_events(class_id,cover_id,request_id,action,version,device_id) values(classroom,c.id,key,'approve',c.version+1,c.device_id);
 end loop;
end $$;
create function public.run_pilot_duty_automation(target_class uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.pilot_classes where id=target_class and owner_id=pilot_private.require_teacher() and deleted_at is null) then raise exception 'Duty access denied' using errcode='42501';end if;
 perform pilot_private.reconcile_duty(target_class);perform pilot_private.settle_duty(target_class);
end $$;
create function public.configure_pilot_duty_automation(target_class uuid,is_enabled boolean) returns void language plpgsql security definer set search_path='' as $$
declare c record;
begin
 perform 1 from public.pilot_classes where id=target_class and owner_id=pilot_private.require_teacher() and deleted_at is null and 'duty'=any(enabled_modules) and (is_enabled is not true or 'routines'=any(enabled_modules)) for update;
 if not found or is_enabled is null then raise exception 'Duty access denied' using errcode='42501';end if;
 insert into public.pilot_duty_automation values(target_class,is_enabled,now()) on conflict(class_id) do update set enabled=excluded.enabled,updated_at=now();
 if is_enabled then perform pilot_private.reconcile_duty(target_class);else
 for c in select id,version from public.pilot_duty_covers where class_id=target_class and source='repayment' and status='claimed' for update loop
 update public.pilot_duty_covers set status='cancelled',version=version+1,updated_at=now() where id=c.id;
 insert into public.pilot_duty_cover_events(class_id,cover_id,request_id,action,version,actor_id) values(target_class,c.id,gen_random_uuid(),'cancel',c.version+1,pilot_private.require_teacher());
 end loop;end if;
end $$;
create function pilot_private.duty_attendance_changed() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.day=pilot_private.display_today() then perform pilot_private.reconcile_duty(new.class_id);end if;return new;
end $$;
create trigger pilot_auto_cover_absence after insert or update on public.pilot_attendance for each row execute function pilot_private.duty_attendance_changed();
create function pilot_private.duty_noon_completed() returns trigger language plpgsql security definer set search_path='' as $$
declare c record;
begin
 if new.task_key='noon_cleaning' and new.day=pilot_private.display_today() and new.completed then perform pilot_private.reconcile_duty(new.class_id);perform pilot_private.settle_duty(new.class_id);
 elsif new.task_key='noon_cleaning' and new.day=pilot_private.display_today() and not new.completed and TG_OP='UPDATE' and old.completed and exists(select 1 from public.pilot_duty_automation where class_id=new.class_id and enabled) then
 for c in select id,version from public.pilot_duty_covers where class_id=new.class_id and day=new.day and helper_student_id=new.student_id and status='approved' loop perform public.review_pilot_duty_cover(new.class_id,c.id,c.version,'cancel',gen_random_uuid());end loop;
 end if;return new;
end $$;
create trigger pilot_auto_cover_complete after insert or update on public.pilot_routine_checks for each row execute function pilot_private.duty_noon_completed();

-- Pausing / removing required modules never silently re-enables automation on restore.
create function pilot_private.pause_duty_automation() returns trigger language plpgsql security definer set search_path='' as $$
declare c record;
begin
 if new.deleted_at is not null or not ('duty'=any(new.enabled_modules) and 'routines'=any(new.enabled_modules)) then
 update public.pilot_duty_automation set enabled=false,updated_at=now() where class_id=new.id and enabled;
 for c in select id,version from public.pilot_duty_covers where class_id=new.id and source='repayment' and status='claimed' for update loop
 update public.pilot_duty_covers set status='cancelled',version=version+1,updated_at=now() where id=c.id;
 insert into public.pilot_duty_cover_events(class_id,cover_id,request_id,action,version) values(new.id,c.id,gen_random_uuid(),'cancel',c.version+1);
 end loop;
 end if;return new;
end $$;
create trigger pilot_pause_duty_auto after update of deleted_at,enabled_modules on public.pilot_classes for each row execute function pilot_private.pause_duty_automation();
revoke all on function pilot_private.pause_duty_automation() from public,anon,authenticated;

-- Keep the original signup checks and add debt priority / per-assignment occupancy.
do $$
declare source text;needle text;patched text;
begin
 source:=pg_get_functiondef('public.claim_pilot_display_duty(text,uuid,uuid,uuid,integer)'::regprocedure);
 needle:=' select * into room from public.pilot_classes';
 patched:=replace(source,needle,' perform pilot_private.reconcile_duty(classroom);'||chr(10)||needle);
 needle:='and a.student_id=target_absent;';
 patched:=replace(patched,needle,'and a.student_id=target_absent and not exists(select 1 from public.pilot_duty_cover_jobs used join public.pilot_duty_covers active on active.id=used.cover_id where used.assignment_id=a.id and active.status<>''cancelled'');');
 -- The complete job set is claimed atomically; if all slots were matched automatically, reject signup.
 patched:=replace(patched,' return result;', ' if not exists(select 1 from public.pilot_duty_cover_jobs where cover_id=result) then raise exception ''Work already covered'' using errcode=''40001'';end if; perform pilot_private.settle_duty(classroom); return result;');
 if patched=source then raise exception 'Signup patch missing';end if;execute patched;
end $$;

-- Public display keeps its established token/class checks. Reconciliation runs before displaying open jobs.
alter function public.get_pilot_display_substitutes(text) set schema pilot_private;
revoke all on function pilot_private.get_pilot_display_substitutes(text) from public,anon,authenticated;
create function public.get_pilot_display_substitutes(device_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare classroom uuid:=pilot_private.require_display(device_token);snapshot jsonb;opportunities jsonb;today date:=pilot_private.display_today();term uuid;
begin
 perform pilot_private.reconcile_duty(classroom);perform pilot_private.settle_duty(classroom);
 snapshot:=pilot_private.get_pilot_display_substitutes(device_token);
 if not exists(select 1 from public.pilot_duty_automation where class_id=classroom and enabled) then return snapshot;end if;
 select id into term from public.pilot_terms where class_id=classroom and active;
 select coalesce(jsonb_agg(value),'[]') into opportunities from (
 select jsonb_build_object('student_id',s.id,'name',s.name,'jobs',w.jobs,'cover_id',null,'status',null,'helper_name',null,'coins',case when exists(select 1 from public.pilot_classes where id=classroom and 'rewards'=any(enabled_modules)) then coalesce((select (rules->>'substitute_coins')::integer from public.pilot_reward_rules where class_id=classroom),0) else 0 end,'basis_changed',false,'source','volunteer') value
 from public.pilot_students s join public.pilot_attendance att on att.student_id=s.id and att.class_id=classroom and att.day=today and att.absent
 join lateral(select jsonb_agg(a.job_name order by a.job_id,a.slot) jobs from public.pilot_duty_assignments a join public.pilot_duty_plans p on p.id=a.plan_id where a.class_id=classroom and a.day=today and a.student_id=s.id and p.term_id=term and p.revision=(select max(p2.revision) from public.pilot_duty_plans p2 where p2.class_id=classroom and p2.term_id=term and p2.effective_from<=today) and not exists(select 1 from public.pilot_duty_cover_jobs used join public.pilot_duty_covers active on active.id=used.cover_id where used.assignment_id=a.id and active.status<>'cancelled')) w on w.jobs is not null
 where s.class_id=classroom and s.deleted_at is null
 union all
 select jsonb_build_object('student_id',c.absent_student_id,'name',s.name,'jobs',(select jsonb_agg(a.job_name) from public.pilot_duty_cover_jobs j join public.pilot_duty_assignments a on a.id=j.assignment_id where j.cover_id=c.id),'cover_id',c.id,'status',c.status,'helper_name',h.name,'coins',c.coins,'basis_changed',not coalesce(att.absent,false),'source',c.source)
 from public.pilot_duty_covers c join public.pilot_students s on s.id=c.absent_student_id join public.pilot_students h on h.id=c.helper_student_id left join public.pilot_attendance att on att.class_id=classroom and att.student_id=s.id and att.day=today where c.class_id=classroom and c.day=today and c.status<>'cancelled'
 ) entries;
 return snapshot||jsonb_build_object('opportunities',opportunities,'automatic',true);
end $$;
revoke all on function public.get_pilot_display_substitutes(text),public.run_pilot_duty_automation(uuid),public.configure_pilot_duty_automation(uuid,boolean) from public,anon,authenticated;
grant execute on function public.get_pilot_display_substitutes(text) to anon,authenticated;
grant execute on function public.run_pilot_duty_automation(uuid),public.configure_pilot_duty_automation(uuid,boolean) to authenticated;
revoke all on function pilot_private.reconcile_duty(uuid),pilot_private.settle_duty(uuid),pilot_private.duty_attendance_changed(),pilot_private.duty_noon_completed() from public,anon,authenticated;

-- Lunch can be opened directly, without visiting the contact book first.
alter function public.get_pilot_display_lunch(text) rename to get_pilot_display_lunch_before_auto;
alter function public.get_pilot_display_lunch_before_auto(text) set schema pilot_private;
revoke all on function pilot_private.get_pilot_display_lunch_before_auto(text) from public,anon,authenticated;
create function public.get_pilot_display_lunch(device_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare classroom uuid:=pilot_private.require_display(device_token);
begin
 perform pilot_private.reconcile_duty(classroom);perform pilot_private.settle_duty(classroom);
 return pilot_private.get_pilot_display_lunch_before_auto(device_token);
end $$;
revoke all on function public.get_pilot_display_lunch(text) from public,anon,authenticated;
grant execute on function public.get_pilot_display_lunch(text) to anon,authenticated;

-- New data stays restorable in its matching isolated schema.
do $$
declare source text;signature text;
begin
 foreach signature in array array['public.export_pilot_class(uuid)','pilot_private.backup_class_export(uuid)'] loop
 source:=pg_get_functiondef(signature::regprocedure);
 if position($n$''schema_revision'',55$n$ in source)=0 then raise exception 'Unexpected export revision';end if;
 source:=replace(source,$n$'pilot_duty_makeup_events']$n$,$n$'pilot_duty_makeup_events','pilot_duty_automation']$n$);
 execute replace(source,$n$''schema_revision'',55$n$,$n$''schema_revision'',56$n$);
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
