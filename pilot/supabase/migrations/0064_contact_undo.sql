-- Paired contact tasks: compare the displayed revision; homework undo only the original submission.
begin;
alter table public.pilot_display_submissions add column changed boolean not null default false;
alter table public.pilot_display_submissions add column check_updated_at timestamptz;
alter table public.pilot_display_submissions add column undone_at timestamptz;
do $$
declare definition text;reader regprocedure;
begin
 definition:=pg_get_functiondef('public.submit_pilot_display_homework(text,uuid,uuid,uuid)'::regprocedure);
 if position('previous public.pilot_display_submissions%rowtype; status text; device uuid;' in definition)=0 or position('values(classroom,target_student,target_assignment,device,request_key,status);' in definition)=0 then raise exception 'Unexpected submission definition';end if;
 definition:=replace(definition,'previous public.pilot_display_submissions%rowtype; status text; device uuid;','previous public.pilot_display_submissions%rowtype; status text; device uuid; changed boolean; revision timestamptz;');
 definition:=replace(definition,'if status is null or status=''missing'' then','changed:=status is null or status=''missing''; if changed then');
 definition:=replace(definition,'insert into public.pilot_display_submissions(class_id,student_id,assignment_id,device_id,request_id,observed_status)','select updated_at into revision from public.pilot_homework_checks where class_id=classroom and student_id=target_student and assignment_id=target_assignment; insert into public.pilot_display_submissions(class_id,student_id,assignment_id,device_id,request_id,observed_status,changed,check_updated_at)');
 definition:=replace(definition,'values(classroom,target_student,target_assignment,device,request_key,status);','values(classroom,target_student,target_assignment,device,request_key,status,changed,revision);');
 execute definition;
 reader:=coalesce(to_regprocedure('pilot_private.display_contact_before_59(text,uuid)'),to_regprocedure('public.get_pilot_display_contact(text,uuid)')); definition:=pg_get_functiondef(reader);
 if position('''task_key'',task_key,''completed'',completed' in definition)=0 then raise exception 'Unexpected contact read definition';end if;
 definition:=replace(definition,'''task_key'',task_key,''completed'',completed','''task_key'',task_key,''completed'',completed,''updated_at'',updated_at');
 definition:=replace(definition,$n$'homework_checks',checks$n$,$n$'homework_checks',checks,'undo_submissions',coalesce((select jsonb_agg(jsonb_build_object('assignment_id',r.assignment_id,'request',r.request_id)) from public.pilot_display_submissions r join public.pilot_homework_checks h on h.class_id=r.class_id and h.student_id=r.student_id and h.assignment_id=r.assignment_id join public.pilot_display_devices d on d.class_id=r.class_id and d.id=r.device_id where r.class_id=classroom and r.student_id=selected_student and r.changed and r.undone_at is null and h.status='pending' and h.updated_at=r.check_updated_at and timezone('Asia/Taipei',r.created_at)::date=today and d.token_hash=encode(sha256(convert_to(device_token,'UTF8')),'hex')),'[]'::jsonb)$n$);
 execute definition;
end $$;
create table pilot_private.contact_task_receipts(
 class_id uuid not null references public.pilot_classes(id) on delete cascade,request_id uuid not null,payload jsonb not null,result timestamptz not null,primary key(class_id,request_id)
);
alter table pilot_private.contact_task_receipts enable row level security;
revoke all on pilot_private.contact_task_receipts from public,anon,authenticated;
create function public.set_pilot_display_contact_task(device_token text,target_student uuid,routine_key text,completed boolean,expected_completed boolean,expected_revision timestamptz,request_key uuid) returns timestamptz
language plpgsql security definer set search_path='' as $$
declare classroom uuid:=pilot_private.require_display(device_token);today date:=pilot_private.display_today();term uuid;device uuid;source text;contact_ok boolean;done boolean;revision timestamptz;payload jsonb;prior pilot_private.contact_task_receipts%rowtype;
begin
 perform 1 from public.pilot_classes where id=classroom and deleted_at is null and 'routines'=any(enabled_modules) for update;
 if not found then raise exception 'Contact routine access denied' using errcode='42501';end if;
 perform pilot_private.require_display(device_token);
 if request_key is null or completed is null or expected_completed is null or routine_key is null or routine_key not in ('morning_cleaning','contact_book_copied','summer_homework_submitted') then raise exception 'Invalid contact task' using errcode='23514';end if;
 select id into device from public.pilot_display_devices where class_id=classroom and token_hash=encode(sha256(convert_to(device_token,'UTF8')),'hex');
 payload:=jsonb_build_array(device,target_student,today,routine_key,completed,expected_completed,expected_revision);
 select * into prior from pilot_private.contact_task_receipts where class_id=classroom and request_id=request_key;
 if found then if prior.payload<>payload then raise exception 'Contact request conflict' using errcode='23514';end if;return prior.result;end if;
 if not exists(select 1 from public.pilot_students where class_id=classroom and id=target_student and deleted_at is null) then raise exception 'Student access denied' using errcode='42501';end if;
 if exists(select 1 from public.pilot_attendance where class_id=classroom and student_id=target_student and day=today and absent) then raise exception 'Student is absent' using errcode='23514';end if;
 select id into term from public.pilot_terms where class_id=classroom and active;
 if term is not null and pilot_private.is_school_day(term,today) then
  source:='pilot_routine_checks';
  if routine_key='summer_homework_submitted' then raise exception 'Invalid routine' using errcode='23514';end if;
  if routine_key='contact_book_copied' then
   contact_ok:=exists(select 1 from public.pilot_classes where id=classroom and enabled_modules && array['homework','contact']) and exists(select 1 from public.pilot_contact_days where class_id=classroom and term_id=term and day=today);
   if to_regclass('public.pilot_contact_entries') is not null then execute 'select $1 or exists(select 1 from public.pilot_contact_entries where class_id=$2 and day=$3 and content<>'''')' into contact_ok using contact_ok,classroom,today;end if;
   if not contact_ok then raise exception 'Contact book required' using errcode='23514';end if;
  end if;
  select c.completed,c.updated_at into done,revision from public.pilot_routine_checks c where c.class_id=classroom and c.term_id=term and c.student_id=target_student and c.day=today and c.task_key=routine_key for update;
 else
  source:='pilot_return_checks';
  if routine_key='contact_book_copied' or not exists(select 1 from public.pilot_return_days where class_id=classroom and day=today and enabled) then raise exception 'Active return day required' using errcode='23514';end if;
  select c.completed,c.updated_at into done,revision from public.pilot_return_checks c where c.class_id=classroom and c.student_id=target_student and c.day=today and c.task_key=routine_key for update;
 end if;
 if coalesce(done,false)<>expected_completed or revision is distinct from expected_revision then raise exception 'Task changed; refresh' using errcode='40001';end if;
 if coalesce(done,false)<>completed then
  insert into pilot_private.display_operation_context values(pg_backend_pid(),txid_current(),classroom,target_student,device,today,routine_key,source);
  if source='pilot_routine_checks' then
   insert into public.pilot_routine_checks(class_id,term_id,student_id,day,task_key,completed,completed_at) values(classroom,term,target_student,today,routine_key,completed,case when completed then now() else null end)
   on conflict(term_id,student_id,day,task_key) do update set completed=excluded.completed,completed_at=excluded.completed_at,updated_at=clock_timestamp() returning updated_at into revision;
  else
   insert into public.pilot_return_checks(class_id,student_id,day,task_key,completed,completed_at) values(classroom,target_student,today,routine_key,completed,case when completed then now() else null end)
   on conflict(class_id,day,student_id,task_key) do update set completed=excluded.completed,completed_at=excluded.completed_at,updated_at=clock_timestamp() returning updated_at into revision;
  end if;
  delete from pilot_private.display_operation_context where backend=pg_backend_pid() and transaction_id=txid_current();
 end if;
 revision:=coalesce(revision,clock_timestamp());
 insert into pilot_private.contact_task_receipts values(classroom,request_key,payload,revision);return revision;
end $$;
create function public.undo_pilot_display_homework(device_token text,target_student uuid,submission_request uuid) returns text
language plpgsql security definer set search_path='' as $$
declare classroom uuid:=pilot_private.require_display(device_token);today date:=pilot_private.display_today();receipt public.pilot_display_submissions%rowtype;current_status text;revision timestamptz;device uuid;
begin
 perform 1 from public.pilot_classes where id=classroom and deleted_at is null and 'homework'=any(enabled_modules) for update;
 if not found then raise exception 'Homework access denied' using errcode='42501';end if;
 perform pilot_private.require_display(device_token);
 select id into device from public.pilot_display_devices where class_id=classroom and token_hash=encode(sha256(convert_to(device_token,'UTF8')),'hex');
 select * into receipt from public.pilot_display_submissions where class_id=classroom and request_id=submission_request and student_id=target_student and device_id=device for update;
 if not found or not receipt.changed then raise exception 'Own changed submission required' using errcode='42501';end if;
 if not exists(select 1 from public.pilot_students where class_id=classroom and id=target_student and deleted_at is null) or exists(select 1 from public.pilot_attendance where class_id=classroom and student_id=target_student and day=today and absent) then raise exception 'Student unavailable' using errcode='23514';end if;
 if not exists(select 1 from public.pilot_assignments a join public.pilot_terms t on t.id=a.term_id and t.class_id=a.class_id where a.class_id=classroom and a.id=receipt.assignment_id and not a.archived and t.active and a.due_day=today and pilot_private.is_school_day(t.id,today)) or timezone('Asia/Taipei',receipt.created_at)::date<>today then raise exception 'Today submission required' using errcode='23514';end if;
 select h.status,h.updated_at into current_status,revision from public.pilot_homework_checks h where h.class_id=classroom and h.student_id=target_student and h.assignment_id=receipt.assignment_id for update;
 if receipt.undone_at is not null then return coalesce(current_status,'missing');end if;
 if current_status<>'pending' or revision is distinct from receipt.check_updated_at then return 'protected';end if;
 update public.pilot_homework_checks set status='missing',updated_at=clock_timestamp() where class_id=classroom and student_id=target_student and assignment_id=receipt.assignment_id;
 update public.pilot_display_submissions set undone_at=now() where id=receipt.id;
 return 'missing';
end $$;
revoke all on function public.set_pilot_display_contact_task(text,uuid,text,boolean,boolean,timestamptz,uuid),public.undo_pilot_display_homework(text,uuid,uuid) from public,anon,authenticated;
grant execute on function public.set_pilot_display_contact_task(text,uuid,text,boolean,boolean,timestamptz,uuid),public.undo_pilot_display_homework(text,uuid,uuid) to anon,authenticated;
commit;
