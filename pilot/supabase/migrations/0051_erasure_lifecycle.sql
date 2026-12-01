-- Explicit erasure differs from indefinite pause. No existing class is scheduled.
begin;
create table pilot_private.class_erasure_requests(
 id uuid primary key default gen_random_uuid(),class_id uuid not null references public.pilot_classes(id) on delete cascade,
 teacher_id uuid not null references public.pilot_teachers(id),request_id uuid not null,requested_at timestamptz not null,
 purge_after timestamptz not null,paused_at timestamptz not null,restored_at timestamptz,note text not null,
 unique(teacher_id,request_id),check(purge_after=requested_at+interval '30 days')
);
create unique index pilot_class_pending_erasure on pilot_private.class_erasure_requests(class_id) where restored_at is null;
create table pilot_private.account_erasure_requests(
 id uuid primary key default gen_random_uuid(),teacher_id uuid not null references public.pilot_teachers(id) on delete cascade,
 request_id uuid not null,requested_at timestamptz not null,purge_after timestamptz not null,restored_at timestamptz,note text not null,
 unique(teacher_id,request_id),check(purge_after=requested_at+interval '30 days')
);
create unique index pilot_account_pending_erasure on pilot_private.account_erasure_requests(teacher_id) where restored_at is null;
create table pilot_private.erasure_receipts(id uuid primary key default gen_random_uuid(),kind text not null,class_count integer not null,finished_at timestamptz not null default now());
create table pilot_private.erasure_events(id uuid primary key default gen_random_uuid(),teacher_id uuid not null references public.pilot_teachers(id) on delete cascade,request_id uuid not null,action text not null,target_id uuid,note text not null default '',created_at timestamptz not null default now(),unique(teacher_id,request_id));
alter table pilot_private.class_erasure_requests enable row level security;
alter table pilot_private.account_erasure_requests enable row level security;
alter table pilot_private.erasure_receipts enable row level security;
alter table pilot_private.erasure_events enable row level security;
revoke all on pilot_private.class_erasure_requests,pilot_private.account_erasure_requests,pilot_private.erasure_receipts,pilot_private.erasure_events from public,anon,authenticated;
create function pilot_private.erasure_now() returns timestamptz language sql stable set search_path='' as $$select now()$$;
create function pilot_private.erasure_identity() returns uuid language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid();
begin
 if who is null or auth.jwt()->'app_metadata'->>'provider' is distinct from 'google' or not exists(select 1 from public.pilot_teachers where id=who)
  then raise exception 'Account lifecycle access denied' using errcode='42501';end if;
 return who;
end $$;
create function public.get_pilot_erasure_state() returns jsonb language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.erasure_identity();
begin
 return jsonb_build_object('account_pending',(select jsonb_build_object('id',id,'requested_at',requested_at,'purge_after',purge_after) from pilot_private.account_erasure_requests where teacher_id=who and restored_at is null),
 'classes',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'class_id',c.id,'name',c.name,'requested_at',r.requested_at,'purge_after',r.purge_after) order by r.requested_at) from pilot_private.class_erasure_requests r join public.pilot_classes c on c.id=r.class_id where r.teacher_id=who and r.restored_at is null),'[]'::jsonb));
end $$;
create function public.request_pilot_erasure(target_class uuid,request_key uuid,confirmation text,action_note text) returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.erasure_identity();room public.pilot_classes%rowtype;stamp timestamptz:=pilot_private.erasure_now();r record;prior pilot_private.erasure_events%rowtype;
begin
 if request_key is null or action_note is null or char_length(btrim(action_note)) not between 1 and 200 or confirmation is distinct from (case when target_class is null then '刪除帳號' else '刪除班級' end) then raise exception 'Explicit erasure confirmation required' using errcode='23514';end if;
 perform pg_advisory_xact_lock(hashtextextended(who::text,0));
 select * into prior from pilot_private.erasure_events where teacher_id=who and request_id=request_key;
 if found then
  if prior.action<>'request' or prior.target_id is distinct from target_class or prior.note<>btrim(action_note) then raise exception 'Erasure request conflict' using errcode='23514';end if;
  return;
 end if;
 perform pilot_private.require_teacher();
 if exists(select 1 from pilot_private.account_erasure_requests where teacher_id=who and restored_at is null) then raise exception 'Account already pending erasure' using errcode='23514';end if;
 if target_class is not null then
  select * into room from public.pilot_classes where id=target_class and owner_id=who for update;
  if not found then raise exception 'Erasure class access denied' using errcode='42501';end if;
  if exists(select 1 from pilot_private.class_erasure_requests where class_id=target_class and restored_at is null) then raise exception 'Class already pending erasure' using errcode='23514';end if;
  if room.deleted_at is null then perform public.change_pilot_class_state(target_class,'pause',null,gen_random_uuid(),'申請刪除班級');end if;
  select deleted_at into room.deleted_at from public.pilot_classes where id=target_class;
  insert into pilot_private.class_erasure_requests(class_id,teacher_id,request_id,requested_at,purge_after,paused_at,note) values(target_class,who,request_key,stamp,stamp+interval '30 days',room.deleted_at,btrim(action_note));
 else
  for r in select * from public.pilot_classes where owner_id=who order by id for update loop
   if r.deleted_at is null then perform public.change_pilot_class_state(r.id,'pause',null,gen_random_uuid(),'申請刪除帳號');end if;
  end loop;
  insert into pilot_private.account_erasure_requests(teacher_id,request_id,requested_at,purge_after,note) values(who,request_key,stamp,stamp+interval '30 days',btrim(action_note));
  update public.pilot_teachers set active=false where id=who;
 end if;
 insert into pilot_private.erasure_events(teacher_id,request_id,action,target_id,note) values(who,request_key,'request',target_class,btrim(action_note));
end $$;
create function public.restore_pilot_erasure(target_request uuid,request_key uuid) returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.erasure_identity();a pilot_private.account_erasure_requests%rowtype;c pilot_private.class_erasure_requests%rowtype;prior pilot_private.erasure_events%rowtype;stamp timestamptz:=pilot_private.erasure_now();
begin
 if target_request is null or request_key is null then raise exception 'Restore fields required' using errcode='23514';end if;
 perform pg_advisory_xact_lock(hashtextextended(who::text,0));
 select * into prior from pilot_private.erasure_events where teacher_id=who and request_id=request_key;
 if found then
  if prior.action<>'restore' or prior.target_id is distinct from target_request then raise exception 'Restore request conflict' using errcode='23514';end if;
  return;
 end if;
 select * into a from pilot_private.account_erasure_requests where teacher_id=who and id=target_request for update;
 if found then
  if a.restored_at is not null or stamp>=a.purge_after then raise exception 'Account restore window closed' using errcode='23514';end if;
  update pilot_private.account_erasure_requests set restored_at=stamp where id=a.id;
  update public.pilot_teachers set active=true where id=who;
 else
  perform pilot_private.require_teacher();
  if exists(select 1 from pilot_private.account_erasure_requests where teacher_id=who and restored_at is null) then raise exception 'Restore account first' using errcode='23514';end if;
  select * into c from pilot_private.class_erasure_requests where teacher_id=who and id=target_request for update;
  if not found then raise exception 'Restore access denied' using errcode='42501';end if;
  if c.restored_at is not null or stamp>=c.purge_after then raise exception 'Class restore window closed' using errcode='23514';end if;
  update pilot_private.class_erasure_requests set restored_at=stamp where id=c.id;
  perform public.change_pilot_class_state(c.class_id,'resume',c.paused_at,gen_random_uuid(),'取消刪除並復原班級');
 end if;
 insert into pilot_private.erasure_events(teacher_id,request_id,action,target_id) values(who,request_key,'restore',target_request);
end $$;
-- A pause/resume button may not bypass the erasure deadline. Account restore
-- deliberately leaves all classes paused and all device/reward switches closed.
do $$
declare definition text;needle text:=$n$if class_action='pause' then$n$;
begin
 definition:=pg_get_functiondef('public.change_pilot_class_state(uuid,text,timestamptz,uuid,text)'::regprocedure);
 if position(needle in definition)=0 then raise exception 'Unexpected class state definition';end if;
 execute replace(definition,needle,$n$if exists(select 1 from pilot_private.class_erasure_requests where class_id=target_class and restored_at is null) then raise exception 'Use erasure restoration within 30 days' using errcode='23514';end if;
 if class_action='pause' then$n$);
end $$;
-- A request waiting for the teacher lock must recheck account access after
-- an account-deletion transaction disables the teacher ahead of it.
do $$
declare definition text;needle text;
begin
 definition:=pg_get_functiondef('public.create_pilot_class(text)'::regprocedure);
 needle:='perform pg_advisory_xact_lock(hashtextextended(owner::text, 0));';
 if position(needle in definition)=0 then raise exception 'Unexpected class creation lock';end if;
 execute replace(definition,needle,needle||' perform pilot_private.require_teacher();');
 definition:=pg_get_functiondef('public.change_pilot_class_state(uuid,text,timestamptz,uuid,text)'::regprocedure);
 needle:='perform pg_advisory_xact_lock(hashtextextended(teacher::text,0));';
 if position(needle in definition)=0 then raise exception 'Unexpected class state lock';end if;
 execute replace(definition,needle,needle||' perform pilot_private.require_teacher();');
end $$;
-- CASCADE only inside class-owned business graphs, never from teacher actor IDs.
-- Teacher and class deletion remain inaccessible except through the private worker.
do $$
declare fk record;definition text;
begin
 for fk in select c.oid,c.conname,n.nspname,t.relname from pg_constraint c join pg_class t on t.oid=c.conrelid join pg_namespace n on n.oid=t.relnamespace join pg_class parent on parent.oid=c.confrelid join pg_namespace pn on pn.oid=parent.relnamespace
 where c.contype='f' and pn.nspname='public' and parent.relname like 'pilot_%' and parent.relname<>'pilot_teachers' and ((n.nspname='public' and t.relname like 'pilot_%') or n.nspname='pilot_private') loop
  definition:=pg_get_constraintdef(fk.oid);
  if definition like '%ON DELETE CASCADE%' then continue;end if;
  if definition like '%ON DELETE %' then raise exception 'Unexpected deletion action';end if;
  execute format('alter table %I.%I drop constraint %I',fk.nspname,fk.relname,fk.conname);
  execute format('alter table %I.%I add constraint %I %s on delete cascade',fk.nspname,fk.relname,fk.conname,definition);
 end loop;
end $$;
create function pilot_private.purge_expired_erasure() returns jsonb language plpgsql security definer set search_path='' as $$
declare r record;stamp timestamptz:=pilot_private.erasure_now();classes integer:=0;accounts integer:=0;n integer;
begin
 perform pg_advisory_xact_lock(hashtextextended('pilot-erasure-worker',0));
 for r in select a.* from pilot_private.account_erasure_requests a where a.restored_at is null and a.purge_after<=stamp order by a.purge_after,a.id limit 20 loop
  perform pg_advisory_xact_lock(hashtextextended(r.teacher_id::text,0));
  perform 1 from pilot_private.account_erasure_requests where id=r.id and restored_at is null and purge_after<=stamp for update;
  if not found then continue;end if;
  perform 1 from public.pilot_classes where owner_id=r.teacher_id order by id for update;
  select count(*)::integer into n from public.pilot_classes where owner_id=r.teacher_id;
  delete from public.pilot_classes where owner_id=r.teacher_id;
  delete from public.pilot_teachers where id=r.teacher_id and not active;
  if not found then raise exception 'Account unexpectedly active during purge';end if;
  delete from auth.users where id=r.teacher_id;
  insert into pilot_private.erasure_receipts(kind,class_count,finished_at) values('account',n,stamp);
  classes:=classes+n;accounts:=accounts+1;
 end loop;
 for r in select * from pilot_private.class_erasure_requests where restored_at is null and purge_after<=stamp order by purge_after,id limit 20 loop
  perform pg_advisory_xact_lock(hashtextextended(r.teacher_id::text,0));
  perform 1 from pilot_private.class_erasure_requests where id=r.id and restored_at is null and purge_after<=stamp for update;
  if not found then continue;end if;
  delete from public.pilot_classes where id=r.class_id and owner_id=r.teacher_id and deleted_at is not null;
  if not found then raise exception 'Class unexpectedly active during purge';end if;
  insert into pilot_private.erasure_receipts(kind,class_count,finished_at) values('class',1,stamp);classes:=classes+1;
 end loop;
 return jsonb_build_object('classes',classes,'accounts',accounts);
end $$;
revoke all on function pilot_private.erasure_now(),pilot_private.erasure_identity(),pilot_private.purge_expired_erasure(),public.get_pilot_erasure_state(),public.request_pilot_erasure(uuid,uuid,text,text),public.restore_pilot_erasure(uuid,uuid) from public,anon,authenticated;
grant execute on function public.get_pilot_erasure_state(),public.request_pilot_erasure(uuid,uuid,text,text),public.restore_pilot_erasure(uuid,uuid) to authenticated;
notify pgrst,'reload schema';
commit;
