-- Same teacher/class scope as existing reads and checks. No new tables or reward rules.
begin;
create index pilot_pending_homework_queue on public.pilot_homework_checks(class_id,updated_at,assignment_id,student_id) where status='pending';
create index pilot_pending_cover_queue on public.pilot_duty_covers(class_id,created_at,id) where status='claimed';
create index pilot_requested_rewards_queue on public.pilot_student_rewards(class_id,requested_at,id) where status='requested';
create function public.get_pilot_workspace_queue(target_class uuid,homework_page integer default 1,cover_page integer default 1,reward_page integer default 1) returns jsonb
language plpgsql security definer set search_path='' as $$
declare teacher uuid:=pilot_private.require_teacher(); room public.pilot_classes%rowtype; homework jsonb:='{"total":0,"rows":[]}'::jsonb; covers jsonb:=homework; rewards jsonb:=homework;
begin
 select * into room from public.pilot_classes where id=target_class and owner_id=teacher and deleted_at is null;
 if not found then raise exception 'Workspace access denied' using errcode='42501'; end if;
 if homework_page is null or cover_page is null or reward_page is null or least(homework_page,cover_page,reward_page)<1 or greatest(homework_page,cover_page,reward_page)>100000 then raise exception 'Invalid queue page' using errcode='23514'; end if;
 if 'homework'=any(room.enabled_modules) then
  with eligible as (
   select h.assignment_id,h.student_id,h.updated_at,s.seat,s.name student_name,a.content,a.contact_day,a.due_day,w.subject,w.name workbook_name
   from public.pilot_homework_checks h join public.pilot_assignments a on a.id=h.assignment_id and a.class_id=h.class_id
   join public.pilot_students s on s.id=h.student_id and s.class_id=h.class_id
   join public.pilot_workbooks w on w.id=a.workbook_id and w.class_id=a.class_id
   where h.class_id=target_class and h.status='pending' and not a.archived and not w.archived and s.deleted_at is null and a.due_day<=(now() at time zone 'Asia/Taipei')::date
  ), page as (select * from eligible order by updated_at,assignment_id,student_id offset (homework_page-1)*12 limit 12)
  select jsonb_build_object('total',(select count(*) from eligible),'rows',coalesce((select jsonb_agg(to_jsonb(p) order by p.updated_at,p.assignment_id,p.student_id) from page p),'[]'::jsonb)) into homework;
 end if;
 if 'duty'=any(room.enabled_modules) then
  with eligible as (
   select c.id,c.helper_student_id student_id,c.version,c.created_at,c.day,c.coins,h.seat,h.name student_name,h.deleted_at,
   s.name absent_name,(select string_agg(a.job_name,'、' order by a.group_key,a.job_name,a.slot) from public.pilot_duty_cover_jobs j join public.pilot_duty_assignments a on a.id=j.assignment_id and a.class_id=j.class_id where j.class_id=c.class_id and j.cover_id=c.id) jobs
   from public.pilot_duty_covers c join public.pilot_students h on h.id=c.helper_student_id and h.class_id=c.class_id
   join public.pilot_students s on s.id=c.absent_student_id and s.class_id=c.class_id where c.class_id=target_class and c.status='claimed'
  ), page as (select * from eligible order by created_at,id offset (cover_page-1)*12 limit 12)
  select jsonb_build_object('total',(select count(*) from eligible),'rows',coalesce((select jsonb_agg(to_jsonb(p) order by p.created_at,p.id) from page p),'[]'::jsonb)) into covers;
 end if;
 if 'rewards'=any(room.enabled_modules) then
  with eligible as (
   select r.id,r.student_id,r.version,r.requested_at,r.item_name,r.item_icon,r.source,s.seat,s.name student_name,s.deleted_at
   from public.pilot_student_rewards r join public.pilot_students s on s.id=r.student_id and s.class_id=r.class_id where r.class_id=target_class and r.status='requested'
  ), page as (select * from eligible order by requested_at,id offset (reward_page-1)*12 limit 12)
  select jsonb_build_object('total',(select count(*) from eligible),'rows',coalesce((select jsonb_agg(to_jsonb(p) order by p.requested_at,p.id) from page p),'[]'::jsonb)) into rewards;
 end if;
 return jsonb_build_object('homework',homework,'cover',covers,'reward',rewards);
end;$$;
create function public.review_pilot_pending_homework(target_class uuid,target_assignment uuid,target_student uuid,expected_updated_at timestamptz,homework_status text) returns void
language plpgsql security definer set search_path='' as $$
declare prior public.pilot_homework_checks%rowtype;
begin
 perform pilot_private.lock_homework_class(target_class);
 if expected_updated_at is null or homework_status is null or homework_status not in ('completed','correction') then raise exception 'Invalid homework review' using errcode='23514'; end if;
 select * into prior from public.pilot_homework_checks where class_id=target_class and assignment_id=target_assignment and student_id=target_student for update;
 if not found or prior.status<>'pending' or prior.updated_at is distinct from expected_updated_at then raise exception 'Homework changed; reload' using errcode='PT409'; end if;
 if not exists(select 1 from public.pilot_assignments a join public.pilot_workbooks w on w.id=a.workbook_id and w.class_id=a.class_id where a.class_id=target_class and a.id=target_assignment and not a.archived and not w.archived) then raise exception 'Homework changed; reload' using errcode='PT409'; end if;
 perform public.set_pilot_homework_check(target_class,target_assignment,target_student,homework_status);
end;$$;
revoke all on function public.get_pilot_workspace_queue(uuid,integer,integer,integer),public.review_pilot_pending_homework(uuid,uuid,uuid,timestamptz,text) from public,anon,authenticated;
grant execute on function public.get_pilot_workspace_queue(uuid,integer,integer,integer),public.review_pilot_pending_homework(uuid,uuid,uuid,timestamptz,text) to authenticated;
notify pgrst, 'reload schema';
commit;
