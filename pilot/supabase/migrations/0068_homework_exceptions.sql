-- Individual arrangements retain actual submission status and audited history.
begin;
create table public.pilot_homework_exceptions(
 class_id uuid not null references public.pilot_classes(id) on delete cascade,
 assignment_id uuid not null,student_id uuid not null,
 kind text not null check(kind in ('normal','exempt','extended')),due_day date,
 note text not null default '' check(char_length(note)<=200),version integer not null check(version>0),
 actor_id uuid not null references public.pilot_teachers(id),updated_at timestamptz not null default now(),
 primary key(assignment_id,student_id),
 foreign key(class_id,assignment_id) references public.pilot_assignments(class_id,id) on delete cascade,
 foreign key(class_id,student_id) references public.pilot_students(class_id,id) on delete cascade,
 check((kind='extended' and due_day is not null) or (kind<>'extended' and due_day is null))
);
create table public.pilot_homework_exception_history(like public.pilot_homework_exceptions including defaults including constraints);
alter table public.pilot_homework_exception_history add primary key(assignment_id,student_id,version);
alter table public.pilot_homework_exception_history add foreign key(class_id) references public.pilot_classes(id) on delete cascade;
alter table public.pilot_homework_exception_history add foreign key(class_id,assignment_id) references public.pilot_assignments(class_id,id) on delete cascade;
alter table public.pilot_homework_exception_history add foreign key(class_id,student_id) references public.pilot_students(class_id,id) on delete cascade;
create index pilot_exception_day on public.pilot_homework_exceptions(class_id,due_day);
create index pilot_exception_history_time on public.pilot_homework_exception_history(class_id,assignment_id,student_id,updated_at desc,version desc);
alter table public.pilot_homework_exceptions enable row level security;
alter table public.pilot_homework_exception_history enable row level security;
revoke all on public.pilot_homework_exceptions,public.pilot_homework_exception_history from public,anon,authenticated;
grant select on public.pilot_homework_exceptions,public.pilot_homework_exception_history to authenticated;
create policy exception_owner on public.pilot_homework_exceptions for select to authenticated using(exists(select 1 from public.pilot_classes c where c.id=class_id));
create policy exception_history_owner on public.pilot_homework_exception_history for select to authenticated using(exists(select 1 from public.pilot_classes c where c.id=class_id));
create function pilot_private.homework_due(room uuid,assignment uuid,student uuid,original_day date,as_of timestamptz default null) returns date language plpgsql stable security definer set search_path='' as $$
declare rule record;
begin
 if as_of is null then select kind,due_day into rule from public.pilot_homework_exceptions where class_id=room and assignment_id=assignment and student_id=student;
 else select kind,due_day into rule from public.pilot_homework_exception_history where class_id=room and assignment_id=assignment and student_id=student and updated_at<as_of order by version desc limit 1;end if;
 if found then return case rule.kind when 'exempt' then null when 'extended' then rule.due_day else original_day end;end if;
 return original_day;
end $$;
revoke all on function pilot_private.homework_due(uuid,uuid,uuid,date,timestamptz) from public,anon,authenticated;
create function public.set_pilot_homework_exception(target_class uuid,target_assignment uuid,target_student uuid,arrangement text,extended_day date,arrangement_note text,expected_version integer) returns integer language plpgsql security definer set search_path='' as $$
declare a public.pilot_assignments%rowtype;prior public.pilot_homework_exceptions%rowtype;revision integer;teacher uuid:=pilot_private.require_teacher();
begin
 perform pilot_private.lock_homework_class(target_class);
 select x.* into a from public.pilot_assignments x join public.pilot_terms t on t.id=x.term_id and t.class_id=x.class_id join public.pilot_workbooks w on w.id=x.workbook_id and w.class_id=x.class_id where x.id=target_assignment and x.class_id=target_class and not x.archived and t.active and not w.archived;
 if not found or not exists(select 1 from public.pilot_students where class_id=target_class and id=target_student and deleted_at is null) then raise exception 'Arrangement access denied' using errcode='42501';end if;
 if arrangement is null or arrangement not in ('normal','exempt','extended') or arrangement_note is null or char_length(arrangement_note)>200 or expected_version is null or expected_version<0 or (arrangement='extended' and (extended_day is null or extended_day<=a.due_day or extended_day>'2100-12-31' or not pilot_private.is_school_day(a.term_id,extended_day))) or (arrangement<>'extended' and extended_day is not null) then raise exception 'Invalid arrangement' using errcode='23514';end if;
 if arrangement='exempt' and exists(select 1 from public.pilot_homework_checks where class_id=target_class and assignment_id=target_assignment and student_id=target_student and status='completed') then raise exception 'Return completed homework before exemption' using errcode='23514';end if;
 select * into prior from public.pilot_homework_exceptions where assignment_id=target_assignment and student_id=target_student for update;
 if found and prior.kind=arrangement and prior.due_day is not distinct from extended_day and prior.note=btrim(arrangement_note) then return prior.version;end if;
 if coalesce(prior.version,0)<>expected_version then raise exception 'Arrangement changed' using errcode='PT409';end if;
 revision:=coalesce(prior.version,0)+1;
 insert into public.pilot_homework_exceptions(class_id,assignment_id,student_id,kind,due_day,note,version,actor_id) values(target_class,target_assignment,target_student,arrangement,extended_day,btrim(arrangement_note),revision,teacher)
 on conflict(assignment_id,student_id) do update set kind=excluded.kind,due_day=excluded.due_day,note=excluded.note,version=excluded.version,actor_id=excluded.actor_id,updated_at=now();
 insert into public.pilot_homework_exception_history select * from public.pilot_homework_exceptions where assignment_id=target_assignment and student_id=target_student;
 return revision;
end $$;
revoke all on function public.set_pilot_homework_exception(uuid,uuid,uuid,text,date,text,integer) from public,anon,authenticated;
grant execute on function public.set_pilot_homework_exception(uuid,uuid,uuid,text,date,text,integer) to authenticated;
create function pilot_private.guard_homework_exception() returns trigger language plpgsql security definer set search_path='' as $$
declare original_day date;
begin
 select due_day into original_day from public.pilot_assignments where id=new.assignment_id and class_id=new.class_id;
 if new.status<>'missing' and pilot_private.homework_due(new.class_id,new.assignment_id,new.student_id,original_day) is null then raise exception 'Homework is exempt' using errcode='23514';end if;
 return new;
end $$;
revoke all on function pilot_private.guard_homework_exception() from public,anon,authenticated;
create trigger pilot_homework_exception_guard before insert or update on public.pilot_homework_checks for each row execute function pilot_private.guard_homework_exception();
-- Patch the current definitions, preserving guards added by previous migrations.
do $$
declare definition text;needle text;replacement text;fn text;
begin
 fn:='pilot_private.shop_eligibility(uuid,uuid)';definition:=pg_get_functiondef(fn::regprocedure);
 if position('a.due_day<=today' in definition)=0 then raise exception 'Unexpected shop definition';end if;
 execute replace(definition,'a.due_day<=today','pilot_private.homework_due(a.class_id,a.id,target_student,a.due_day)<=today');
 fn:='public.submit_pilot_display_homework(text,uuid,uuid,uuid)';definition:=pg_get_functiondef(fn::regprocedure);
 if position('a.due_day=today' in definition)=0 then raise exception 'Unexpected submission definition';end if;
 execute replace(definition,'a.due_day=today','pilot_private.homework_due(a.class_id,a.id,target_student,a.due_day)=today');
 fn:='pilot_private.apply_homework_reward()';definition:=pg_get_functiondef(fn::regprocedure);
 needle:='reward_day:=pilot_private.reward_today();';
 if position(needle in definition)=0 then raise exception 'Unexpected reward definition';end if;
 execute replace(definition,needle,needle||' assignment.due_day:=pilot_private.homework_due(new.class_id,new.assignment_id,new.student_id,assignment.due_day); if assignment.due_day is null then return new;end if;');
 fn:='pilot_private.settle_homework_overdue_class(uuid)';definition:=pg_get_functiondef(fn::regprocedure);
 if position('a.due_day=penalty_day' in definition)=0 then raise exception 'Unexpected penalty definition';end if;
 execute replace(definition,'a.due_day=penalty_day','pilot_private.homework_due(a.class_id,a.id,s.id,a.due_day,cutoff)=penalty_day');
 fn:='public.get_pilot_workspace_queue(uuid,integer,integer,integer)';definition:=pg_get_functiondef(fn::regprocedure);
 definition:=replace(definition,'a.content,a.contact_day,a.due_day,w.subject','a.content,a.contact_day,pilot_private.homework_due(a.class_id,a.id,h.student_id,a.due_day) due_day,w.subject');
 if position('and a.due_day<=' in definition)=0 then raise exception 'Unexpected queue definition';end if;
 execute replace(definition,'and a.due_day<=','and pilot_private.homework_due(a.class_id,a.id,h.student_id,a.due_day)<=');
 foreach fn in array array['public.export_pilot_class(uuid)','pilot_private.backup_class_export(uuid)'] loop
  definition:=pg_get_functiondef(fn::regprocedure);
  if position('''pilot_gradebooks'',''pilot_students''' in definition)=0 then raise exception 'Unexpected export definition';end if;
  definition:=replace(definition,'''pilot_gradebooks'',''pilot_students''','''pilot_homework_exceptions'',''pilot_homework_exception_history'',''pilot_gradebooks'',''pilot_students''');
  definition:=regexp_replace(definition,$n$''schema_revision'',\s*[0-9]+$n$,$n$''schema_revision'',68$n$);execute definition;
 end loop;
end $$;
-- Device readers expose only arrangements, never teacher notes or audit actors.
alter function public.get_pilot_display_contact(text,uuid) rename to display_contact_before_68;
revoke all on function public.display_contact_before_68(text,uuid) from public,anon,authenticated;
create function public.get_pilot_display_contact(device_token text,selected_student uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare room uuid:=pilot_private.require_display(device_token);snapshot jsonb;today date:=pilot_private.display_today();term uuid;due jsonb;checks jsonb;
begin
 snapshot:=public.display_contact_before_68(device_token,selected_student);
 if not coalesce((snapshot->>'homework_enabled')::boolean,false) then return snapshot;end if;
 select id into term from public.pilot_terms where class_id=room and active;
 select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'name',b.name,'content',a.content,'contact_day',a.contact_day,'student_ids',(select coalesce(jsonb_agg(s.id),'[]'::jsonb) from public.pilot_students s where s.class_id=room and s.deleted_at is null and pilot_private.homework_due(room,a.id,s.id,a.due_day)=today)) order by a.id),'[]'::jsonb) into due
 from public.pilot_assignments a join public.pilot_workbooks b on b.class_id=a.class_id and b.id=a.workbook_id and not b.archived
 where a.class_id=room and a.term_id=term and not a.archived and (a.due_day=today or exists(select 1 from public.pilot_homework_exceptions e where e.class_id=room and e.assignment_id=a.id and e.kind='extended' and e.due_day=today));
 if jsonb_array_length(due)>1000 then raise exception 'Daily assignment limit' using errcode='23514';end if;
 select coalesce(jsonb_agg(jsonb_build_object('assignment_id',h.assignment_id,'student_id',h.student_id,'status',h.status)),'[]'::jsonb) into checks from public.pilot_homework_checks h where h.class_id=room and h.assignment_id in(select (value->>'id')::uuid from jsonb_array_elements(due));
 return snapshot||jsonb_build_object('due',due,'homework_checks',checks);
end $$;
revoke all on function public.get_pilot_display_contact(text,uuid) from public,anon,authenticated;
grant execute on function public.get_pilot_display_contact(text,uuid) to anon,authenticated;
alter function public.get_pilot_display_debts(text) rename to display_debts_before_68;
revoke all on function public.display_debts_before_68(text) from public,anon,authenticated;
create function public.get_pilot_display_debts(device_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare room uuid:=pilot_private.require_display(device_token);snapshot jsonb;items jsonb;
begin
 snapshot:=public.display_debts_before_68(device_token);
 select coalesce(jsonb_agg(a.value||jsonb_build_object('exceptions',coalesce((select jsonb_agg(jsonb_build_object('assignment_id',e.assignment_id,'student_id',e.student_id,'kind',e.kind,'due_day',e.due_day,'version',e.version)) from public.pilot_homework_exceptions e where e.class_id=room and e.assignment_id=(a.value->>'id')::uuid),'[]'::jsonb))),'[]'::jsonb) into items from jsonb_array_elements(snapshot->'assignments') a;
 return snapshot||jsonb_build_object('assignments',items);
end $$;
revoke all on function public.get_pilot_display_debts(text) from public,anon,authenticated;
grant execute on function public.get_pilot_display_debts(text) to anon,authenticated;
create function public.get_pilot_homework_day(target_class uuid,target_day date) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;teacher uuid:=pilot_private.require_teacher();
begin
 if not exists(select 1 from public.pilot_classes where id=target_class and owner_id=teacher and deleted_at is null and 'homework'=any(enabled_modules)) then raise exception 'Homework read denied' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(a)||jsonb_build_object('exceptions',coalesce((select jsonb_agg(to_jsonb(e)) from public.pilot_homework_exceptions e where e.class_id=target_class and e.assignment_id=a.id),'[]'::jsonb))),'[]'::jsonb) into result from (select a.* from public.pilot_assignments a join public.pilot_terms t on t.id=a.term_id and t.class_id=a.class_id and t.active join public.pilot_workbooks b on b.id=a.workbook_id and b.class_id=a.class_id and not b.archived where a.class_id=target_class and not a.archived and (a.due_day=target_day or exists(select 1 from public.pilot_homework_exceptions e where e.class_id=target_class and e.assignment_id=a.id and e.kind='extended' and e.due_day=target_day)) order by a.contact_day,a.id limit 1001) a;
 return result;
end $$;
revoke all on function public.get_pilot_homework_day(uuid,date) from public,anon,authenticated;
grant execute on function public.get_pilot_homework_day(uuid,date) to authenticated;
commit;
