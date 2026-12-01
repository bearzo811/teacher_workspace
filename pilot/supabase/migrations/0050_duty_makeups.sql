-- Approved cover work can be repaid by transferring an actual future helper slot.
begin;
create table public.pilot_duty_makeups(
 id uuid primary key default gen_random_uuid(),class_id uuid not null,cover_id uuid not null,source_assignment_id uuid not null,
 status text not null default 'pending' check(status in ('pending','scheduled','completed','waived','cancelled')),
 version integer not null default 1,scheduled_assignment_id uuid,scheduled_day date,note text not null default '',
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(class_id,id),unique(cover_id,source_assignment_id),
 foreign key(class_id,cover_id) references public.pilot_duty_covers(class_id,id),
 foreign key(class_id,source_assignment_id) references public.pilot_duty_assignments(class_id,id),
 foreign key(class_id,scheduled_assignment_id) references public.pilot_duty_assignments(class_id,id),
 check(version>0),check((scheduled_assignment_id is null)=(scheduled_day is null))
);
create table public.pilot_duty_makeup_events(
 id uuid primary key default gen_random_uuid(),class_id uuid not null,makeup_id uuid not null,actor_id uuid not null references public.pilot_teachers(id),
 request_id uuid not null,action text not null check(action in ('schedule','complete','waive')),version integer not null,
 target_assignment_id uuid,note text not null,created_at timestamptz not null default now(),unique(class_id,request_id),
 foreign key(class_id,makeup_id) references public.pilot_duty_makeups(class_id,id)
);
alter table public.pilot_duty_makeups enable row level security;
alter table public.pilot_duty_makeup_events enable row level security;
revoke all on public.pilot_duty_makeups,public.pilot_duty_makeup_events from public,anon,authenticated;
grant select on public.pilot_duty_makeups,public.pilot_duty_makeup_events to authenticated;
create policy makeup_owner on public.pilot_duty_makeups for select to authenticated using(exists(select 1 from public.pilot_classes c where c.id=class_id and 'duty'=any(c.enabled_modules)));
create policy makeup_events_owner on public.pilot_duty_makeup_events for select to authenticated using(exists(select 1 from public.pilot_classes c where c.id=class_id and 'duty'=any(c.enabled_modules)));
create function pilot_private.sync_duty_makeups() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status='approved' then
  insert into public.pilot_duty_makeups(class_id,cover_id,source_assignment_id) select new.class_id,new.id,j.assignment_id from public.pilot_duty_cover_jobs j where j.cover_id=new.id on conflict do nothing;
 elsif new.status='cancelled' then
  update public.pilot_duty_makeups set status='cancelled',version=version+1,updated_at=now() where cover_id=new.id and status in ('pending','scheduled');
 end if;
 return new;
end $$;
create trigger pilot_duty_makeup_source after update of status on public.pilot_duty_covers for each row execute function pilot_private.sync_duty_makeups();
insert into public.pilot_duty_makeups(class_id,cover_id,source_assignment_id)
select c.class_id,c.id,j.assignment_id from public.pilot_duty_covers c join public.pilot_duty_cover_jobs j on j.cover_id=c.id where c.status='approved';
create function public.list_pilot_duty_makeups(target_class uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare teacher uuid:=pilot_private.require_teacher();
begin
 if not exists(select 1 from public.pilot_classes where id=target_class and owner_id=teacher and deleted_at is null and 'duty'=any(enabled_modules)) then raise exception 'Makeup access denied' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(r) order by r.priority,r.created_at,r.id) from (
 select m.*,case when m.status in ('pending','scheduled') then 0 else 1 end priority,c.term_id,c.day source_day,c.status cover_status,
 c.absent_student_id,c.helper_student_id,a.job_name,a.job_id,a.weight,t.name student_name,h.name helper_name,
 (m.scheduled_assignment_id is not null and exists(select 1 from public.pilot_duty_assignments original join public.pilot_duty_assignments sa on sa.class_id=original.class_id and sa.day=original.day and sa.job_id=original.job_id and sa.slot=original.slot and sa.weight=original.weight and sa.group_key=original.group_key join public.pilot_duty_plans sp on sp.id=sa.plan_id where original.id=m.scheduled_assignment_id and sa.student_id=c.absent_student_id and sp.revision=(select max(p.revision) from public.pilot_duty_plans p where p.class_id=sp.class_id and p.term_id=sp.term_id and p.effective_from<=sa.day))) schedule_current
 from public.pilot_duty_makeups m join public.pilot_duty_covers c on c.id=m.cover_id join public.pilot_duty_assignments a on a.id=m.source_assignment_id
 join public.pilot_students t on t.id=c.absent_student_id join public.pilot_students h on h.id=c.helper_student_id where m.class_id=target_class
 order by case when m.status in ('pending','scheduled') then 0 else 1 end,m.created_at,m.id limit 200) r),'[]'::jsonb);
end $$;
create function public.manage_pilot_duty_makeup(target_class uuid,target_makeup uuid,expected_version integer,makeup_action text,target_assignment uuid,request_key uuid,action_note text) returns void
language plpgsql security definer set search_path='' as $$
declare teacher uuid:=pilot_private.require_teacher();m public.pilot_duty_makeups%rowtype;c public.pilot_duty_covers%rowtype;origin public.pilot_duty_assignments%rowtype;
 candidate public.pilot_duty_assignments%rowtype;prior public.pilot_duty_makeup_events%rowtype;plan public.pilot_duty_plans%rowtype;
 rows jsonb;roster jsonb;latest integer;created_plan uuid;assigned uuid;today date:=pilot_private.display_today();
begin
 perform 1 from public.pilot_classes where id=target_class and owner_id=teacher and deleted_at is null and 'duty'=any(enabled_modules) for update;
 if not found then raise exception 'Makeup access denied' using errcode='42501';end if;
 if makeup_action is null or makeup_action not in ('schedule','complete','waive') or request_key is null or action_note is null or char_length(btrim(action_note)) not between 1 and 200 then raise exception 'Invalid makeup request' using errcode='23514';end if;
 select * into prior from public.pilot_duty_makeup_events where class_id=target_class and request_id=request_key;
 if found then
  if prior.makeup_id<>target_makeup or prior.action<>makeup_action or prior.version is distinct from expected_version+1 or prior.target_assignment_id is distinct from target_assignment or prior.note<>btrim(action_note) then raise exception 'Makeup request conflict' using errcode='23514';end if;
  return;
 end if;
 select * into m from public.pilot_duty_makeups where class_id=target_class and id=target_makeup for update;
 if not found then raise exception 'Makeup access denied' using errcode='42501';end if;
 if m.version is distinct from expected_version then raise exception 'Makeup changed; reload' using errcode='PT409';end if;
 select * into c from public.pilot_duty_covers where id=m.cover_id;
 select * into origin from public.pilot_duty_assignments where id=m.source_assignment_id;
 if c.status<>'approved' or m.status not in ('pending','scheduled') then raise exception 'Makeup no longer pending' using errcode='23514';end if;
 if makeup_action='schedule' then
  if m.status<>'pending' or target_assignment is null then raise exception 'Pending makeup and future helper slot required' using errcode='23514';end if;
  select * into candidate from public.pilot_duty_assignments where class_id=target_class and id=target_assignment;
  select * into plan from public.pilot_duty_plans where id=candidate.plan_id and term_id=c.term_id;
  if candidate.id is null or plan.id is null or candidate.day<=today or candidate.day<=c.day or candidate.student_id<>c.helper_student_id or candidate.job_id<>origin.job_id or candidate.job_name<>origin.job_name or candidate.weight<>origin.weight or candidate.group_key<>origin.group_key
   or not exists(select 1 from public.pilot_terms where id=c.term_id and active) or not pilot_private.is_school_day(c.term_id,candidate.day)
   or plan.revision<>(select max(p.revision) from public.pilot_duty_plans p where p.class_id=target_class and p.term_id=c.term_id and p.effective_from<=candidate.day)
   or not exists(select 1 from public.pilot_students where class_id=target_class and id=c.absent_student_id and deleted_at is null)
   or exists(select 1 from public.pilot_attendance where class_id=target_class and student_id=c.absent_student_id and day=candidate.day and absent)
  then raise exception 'Makeup slot unavailable or changed' using errcode='PT409';end if;
  if exists(select 1 from public.pilot_duty_plans p where p.class_id=target_class and p.term_id=c.term_id and p.effective_from>candidate.day and p.jobs<>plan.jobs) then raise exception 'Future duty definitions differ' using errcode='23514';end if;
  select coalesce(jsonb_agg(jsonb_build_object('day',a.day,'job_id',a.job_id,'slot',a.slot,'student_id',case when a.id=candidate.id then c.absent_student_id else a.student_id end) order by a.day,a.job_id,a.slot),'[]') into rows
   from public.pilot_duty_assignments a join public.pilot_duty_plans p on p.id=a.plan_id where p.class_id=target_class and p.term_id=c.term_id and a.day>=candidate.day and p.revision=(select max(p2.revision) from public.pilot_duty_plans p2 where p2.class_id=target_class and p2.term_id=c.term_id and p2.effective_from<=a.day);
  select jsonb_agg(jsonb_build_object('id',id,'seat',seat,'name',name) order by seat,id) into roster from public.pilot_students where class_id=target_class and deleted_at is null;
  select max(revision) into latest from public.pilot_duty_plans where class_id=target_class and term_id=c.term_id;
  created_plan:=public.publish_pilot_duty_plan(target_class,c.term_id,candidate.day,plan.jobs,rows,roster,latest,request_key);
  select id into strict assigned from public.pilot_duty_assignments where plan_id=created_plan and day=candidate.day and job_id=candidate.job_id and slot=candidate.slot;
  update public.pilot_duty_makeups set status='scheduled',scheduled_assignment_id=assigned,scheduled_day=candidate.day where id=m.id;
 elsif makeup_action='complete' then
  if target_assignment is not null or m.status<>'scheduled' or m.scheduled_day>today
   or exists(select 1 from public.pilot_attendance where class_id=target_class and student_id=c.absent_student_id and day=m.scheduled_day and absent)
   or not exists(select 1 from public.pilot_duty_assignments original join public.pilot_duty_assignments a on a.class_id=original.class_id and a.day=original.day and a.job_id=original.job_id and a.slot=original.slot and a.weight=original.weight and a.group_key=original.group_key join public.pilot_duty_plans p on p.id=a.plan_id where original.id=m.scheduled_assignment_id and a.student_id=c.absent_student_id and pilot_private.is_school_day(p.term_id,a.day) and p.revision=(select max(p2.revision) from public.pilot_duty_plans p2 where p2.class_id=target_class and p2.term_id=p.term_id and p2.effective_from<=a.day))
  then raise exception 'Check actual makeup work and current schedule' using errcode='23514';end if;
  update public.pilot_duty_makeups set status='completed' where id=m.id;
 else
  if target_assignment is not null then raise exception 'Unexpected makeup assignment' using errcode='23514';end if;
  update public.pilot_duty_makeups set status='waived' where id=m.id;
 end if;
 update public.pilot_duty_makeups set version=version+1,note=btrim(action_note),updated_at=now() where id=m.id;
 insert into public.pilot_duty_makeup_events(class_id,makeup_id,actor_id,request_id,action,version,target_assignment_id,note) values(target_class,m.id,teacher,request_key,makeup_action,m.version+1,target_assignment,btrim(action_note));
end $$;
revoke all on function pilot_private.sync_duty_makeups(),public.list_pilot_duty_makeups(uuid),public.manage_pilot_duty_makeup(uuid,uuid,integer,text,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.list_pilot_duty_makeups(uuid),public.manage_pilot_duty_makeup(uuid,uuid,integer,text,uuid,uuid,text) to authenticated;
-- These new business tables belong in exports and isolated restore.
do $$
declare signature text;definition text;needle text:=$n$'pilot_homework_overdue_entries']$n$;
begin
 foreach signature in array array['public.export_pilot_class(uuid)','pilot_private.backup_class_export(uuid)'] loop
  definition:=pg_get_functiondef(signature::regprocedure);
  if position(needle in definition)=0 or position($n$''schema_revision'',49$n$ in definition)=0 then raise exception 'Unexpected export definition';end if;
  definition:=replace(definition,needle,$n$'pilot_homework_overdue_entries','pilot_duty_makeups','pilot_duty_makeup_events']$n$);
  execute replace(definition,$n$''schema_revision'',49$n$,$n$''schema_revision'',50$n$);
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
