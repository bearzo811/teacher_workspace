-- Independent pilot only. Empty allowlist: installation grants nobody developer access.
-- Reset is reversible archival, never physical deletion or auth impersonation.
begin;
create table pilot_private.developers(teacher_id uuid primary key references public.pilot_teachers(id) on delete cascade,enabled boolean not null default true);
create table pilot_private.welcome_revisions(teacher_id uuid primary key references public.pilot_teachers(id) on delete cascade,revision integer not null default 0 check(revision>=0));
create table pilot_private.developer_reset_plans(
 id uuid primary key default gen_random_uuid(),actor_id uuid not null,class_id uuid not null references public.pilot_classes(id) on delete cascade,
 owner_id uuid not null,created_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '10 minutes',
 basis text not null,snapshot jsonb not null,used_at timestamptz
);
create table pilot_private.developer_events(
 id uuid primary key default gen_random_uuid(),actor_id uuid not null,request_id uuid not null,action text not null check(action in ('welcome','reset','restore')),
 target_teacher uuid not null,class_id uuid,class_name text,note text not null,plan_id uuid,paused_at timestamptz,created_at timestamptz not null default now(),unique(actor_id,request_id)
);
alter table pilot_private.developers enable row level security;
alter table pilot_private.welcome_revisions enable row level security;
alter table pilot_private.developer_reset_plans enable row level security;
alter table pilot_private.developer_events enable row level security;
revoke all on pilot_private.developers,pilot_private.welcome_revisions,pilot_private.developer_reset_plans,pilot_private.developer_events from public,anon,authenticated;
create function pilot_private.require_developer() returns uuid language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.require_teacher();
begin
 if not exists(select 1 from pilot_private.developers where teacher_id=who and enabled) then raise exception 'Developer access denied' using errcode='42501';end if;
 return who;
end $$;
create function public.is_pilot_developer() returns boolean language plpgsql security definer set search_path='' as $$
begin perform pilot_private.require_developer();return true;exception when insufficient_privilege then return false;end $$;
create function public.get_pilot_welcome_revision() returns integer language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.require_teacher();begin return coalesce((select revision from pilot_private.welcome_revisions where teacher_id=who),0);end $$;
create function public.list_pilot_developer_accounts(search_text text default '',page_number integer default 1) returns jsonb language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.require_developer();needle text:=lower(btrim(coalesce(search_text,'')));result jsonb;total integer;
begin
 if length(needle)>200 or page_number is null or page_number not between 1 and 10000 then raise exception 'Invalid account search' using errcode='23514';end if;
 select count(*) into total from auth.users u where exists(select 1 from auth.identities i where i.user_id=u.id and i.provider='google') and (needle='' or position(needle in lower(coalesce(u.email,'')))>0 or exists(select 1 from public.pilot_classes c where c.owner_id=u.id and position(needle in lower(c.name))>0));
 select coalesce(jsonb_agg(row order by created_at desc,id),'[]'::jsonb) into result from (
 select u.id,u.email,u.created_at,u.last_sign_in_at,t.active,
 coalesce((select revision from pilot_private.welcome_revisions where teacher_id=u.id),0) as welcome_revision,
 coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'paused_at',c.deleted_at,'created_at',c.created_at,'modules',c.enabled_modules,
 'students',(select count(*) from public.pilot_students s where s.class_id=c.id and s.deleted_at is null),
 'has_term',exists(select 1 from public.pilot_terms p where p.class_id=c.id and p.active),
 'pending_erasure',exists(select 1 from pilot_private.class_erasure_requests r where r.class_id=c.id and r.restored_at is null),
 'reset_archive',exists(select 1 from pilot_private.developer_events e where e.class_id=c.id and e.action='reset')) order by c.created_at desc,c.id) from public.pilot_classes c where c.owner_id=u.id),'[]'::jsonb) as classes
 from auth.users u left join public.pilot_teachers t on t.id=u.id
 where exists(select 1 from auth.identities i where i.user_id=u.id and i.provider='google') and (needle='' or position(needle in lower(coalesce(u.email,'')))>0 or exists(select 1 from public.pilot_classes c where c.owner_id=u.id and position(needle in lower(c.name))>0))
 order by u.created_at desc,u.id limit 25 offset (page_number-1)*25) row;
 return jsonb_build_object('accounts',result,'total',total,'page',page_number);
end $$;
create function public.replay_pilot_welcome(target_teacher uuid,request_key uuid) returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.require_developer();prior pilot_private.developer_events%rowtype;
begin
 if target_teacher is null or request_key is null then raise exception 'Missing replay target' using errcode='23514';end if;
 perform pg_advisory_xact_lock(hashtextextended(target_teacher::text,0));
 select * into prior from pilot_private.developer_events where actor_id=who and request_id=request_key;
 if found then if prior.action<>'welcome' or prior.target_teacher<>target_teacher then raise exception 'Request conflict' using errcode='23514';end if;return;end if;
 perform 1 from public.pilot_teachers where id=target_teacher and active;
 if not found then raise exception 'Teacher unavailable' using errcode='23514';end if;
 insert into pilot_private.welcome_revisions(teacher_id,revision) values(target_teacher,1) on conflict(teacher_id) do update set revision=welcome_revisions.revision+1;
 insert into pilot_private.developer_events(actor_id,request_id,action,target_teacher,note) values(who,request_key,'welcome',target_teacher,'重新顯示操作提示；保留全部班級資料');
end $$;
create function pilot_private.developer_basis(bundle jsonb) returns text language sql immutable set search_path='' as $$select encode(sha256(convert_to(jsonb_build_object('class',(bundle->>'payload')::jsonb->'class','tables',(bundle->>'payload')::jsonb->'tables')::text,'UTF8')),'hex')$$;
create function public.prepare_pilot_developer_reset(target_class uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.require_developer();room public.pilot_classes%rowtype;bundle jsonb;plan pilot_private.developer_reset_plans%rowtype;
begin
 select * into room from public.pilot_classes where id=target_class;
 if not found then raise exception 'Class unavailable' using errcode='23514';end if;
 perform pg_advisory_xact_lock(hashtextextended(room.owner_id::text,0));
 perform 1 from public.pilot_classes where id=target_class and deleted_at is null for update;
 if not found or exists(select 1 from pilot_private.account_erasure_requests where teacher_id=room.owner_id and restored_at is null) then raise exception 'Class unavailable' using errcode='23514';end if;
 bundle:=pilot_private.backup_class_export(target_class);
 -- Plans contain private business snapshots; never return payload or student records.
 delete from pilot_private.developer_reset_plans where actor_id=who and used_at is null and expires_at<now();
 insert into pilot_private.developer_reset_plans(actor_id,class_id,owner_id,basis,snapshot) values(who,target_class,room.owner_id,pilot_private.developer_basis(bundle),bundle) returning * into plan;
 return jsonb_build_object('id',plan.id,'class_id',room.id,'class_name',room.name,'expires_at',plan.expires_at,'counts',bundle->'counts','sha256',bundle->>'sha256','bytes',bundle->'bytes');
end $$;
create function public.execute_pilot_developer_reset(target_plan uuid,request_key uuid,confirmation text,action_note text) returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.require_developer();plan pilot_private.developer_reset_plans%rowtype;room public.pilot_classes%rowtype;prior pilot_private.developer_events%rowtype;tbl text;shop public.pilot_shop_settings%rowtype;stamp timestamptz:=now();
begin
 if request_key is null or action_note is null or length(btrim(action_note)) not between 1 and 200 then raise exception 'Reset reason required' using errcode='23514';end if;
 select * into plan from pilot_private.developer_reset_plans where id=target_plan and actor_id=who;
 if not found then raise exception 'Reset plan access denied' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(plan.owner_id::text,0));
 select * into prior from pilot_private.developer_events where actor_id=who and request_id=request_key;
 if found then if prior.action<>'reset' or prior.plan_id<>target_plan or prior.note<>btrim(action_note) or prior.class_name is distinct from confirmation then raise exception 'Request conflict' using errcode='23514';end if;return;end if;
 select * into plan from pilot_private.developer_reset_plans where id=target_plan for update;
 select * into room from public.pilot_classes where id=plan.class_id and owner_id=plan.owner_id for update;
 if not found or room.deleted_at is not null or plan.used_at is not null or plan.expires_at<=now() or confirmation is distinct from room.name then raise exception 'Reset confirmation expired or changed' using errcode='40001';end if;
 if exists(select 1 from pilot_private.account_erasure_requests where teacher_id=room.owner_id and restored_at is null) or exists(select 1 from pilot_private.class_erasure_requests where class_id=room.id and restored_at is null) then raise exception 'Erasure pending' using errcode='23514';end if;
 if pilot_private.developer_basis(pilot_private.backup_class_export(room.id))<>plan.basis then raise exception 'Class data changed; prepare again' using errcode='40001';end if;
 update public.pilot_display_devices set revoked_at=coalesce(revoked_at,stamp),code_hash=null where class_id=room.id and revoked_at is null;
 foreach tbl in array array['pilot_routine_reward_settings','pilot_reading_reward_settings','pilot_passport_reward_settings','pilot_homework_reward_settings','pilot_passport_overdue_settings','pilot_homework_overdue_settings'] loop
 execute format('update public.%I set enabled=false,actor_id=$2,updated_at=$3 where class_id=$1 and enabled',tbl) using room.id,who,stamp;end loop;
 select * into shop from public.pilot_shop_settings where class_id=room.id;
 if found and shop.is_open then
 insert into public.pilot_shop_setting_history(class_id,version,is_open,actor_id) values(room.id,shop.version+1,false,who);
 update public.pilot_shop_settings set is_open=false,version=shop.version+1,actor_id=who,updated_at=stamp where class_id=room.id;
 end if;
 update public.pilot_classes set deleted_at=stamp where id=room.id;
 update pilot_private.developer_reset_plans set used_at=stamp where id=plan.id;
 insert into pilot_private.developer_events(actor_id,request_id,action,target_teacher,class_id,class_name,note,plan_id,paused_at) values(who,request_key,'reset',room.owner_id,room.id,room.name,btrim(action_note),plan.id,stamp);
end $$;
create function public.restore_pilot_developer_reset(target_event uuid,request_key uuid,confirmation text) returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=pilot_private.require_developer();event pilot_private.developer_events%rowtype;prior pilot_private.developer_events%rowtype;
begin
 if request_key is null then raise exception 'Request key required' using errcode='23514';end if;
 select * into event from pilot_private.developer_events where id=target_event and action='reset';
 if not found then raise exception 'Reset unavailable' using errcode='23514';end if;
 perform pg_advisory_xact_lock(hashtextextended(event.target_teacher::text,0));
 select * into prior from pilot_private.developer_events where actor_id=who and request_id=request_key;
 if found then if prior.action<>'restore' or prior.plan_id<>event.plan_id or confirmation is distinct from prior.class_name then raise exception 'Request conflict' using errcode='23514';end if;return;end if;
 perform 1 from public.pilot_classes c join public.pilot_teachers t on t.id=c.owner_id where c.id=event.class_id and c.owner_id=event.target_teacher and t.active and c.deleted_at=event.paused_at and c.name=confirmation for update of c;
 if not found or exists(select 1 from public.pilot_classes where owner_id=event.target_teacher and deleted_at is null) or exists(select 1 from pilot_private.class_erasure_requests where class_id=event.class_id and restored_at is null) or exists(select 1 from pilot_private.account_erasure_requests where teacher_id=event.target_teacher and restored_at is null) then raise exception 'Cannot restore while another class is active or state changed' using errcode='40001';end if;
 update public.pilot_classes set deleted_at=null where id=event.class_id;
 insert into pilot_private.developer_events(actor_id,request_id,action,target_teacher,class_id,class_name,note,plan_id) values(who,request_key,'restore',event.target_teacher,event.class_id,event.class_name,'復原封存班級；不重開商店、自動獎勵或白板',event.plan_id);
end $$;
create function public.list_pilot_developer_events() returns jsonb language plpgsql security definer set search_path='' as $$
begin perform pilot_private.require_developer();return coalesce((select jsonb_agg(to_jsonb(e) order by created_at desc,id) from(select id,actor_id,action,target_teacher,class_id,class_name,note,created_at,paused_at from pilot_private.developer_events order by created_at desc,id limit 100)e),'[]'::jsonb);end $$;
revoke all on function pilot_private.require_developer(),pilot_private.developer_basis(jsonb) from public,anon,authenticated;
revoke all on function public.is_pilot_developer(),public.get_pilot_welcome_revision(),public.list_pilot_developer_accounts(text,integer),public.replay_pilot_welcome(uuid,uuid),public.prepare_pilot_developer_reset(uuid),public.execute_pilot_developer_reset(uuid,uuid,text,text),public.restore_pilot_developer_reset(uuid,uuid,text),public.list_pilot_developer_events() from public,anon,authenticated;
grant execute on function public.is_pilot_developer(),public.get_pilot_welcome_revision(),public.list_pilot_developer_accounts(text,integer),public.replay_pilot_welcome(uuid,uuid),public.prepare_pilot_developer_reset(uuid),public.execute_pilot_developer_reset(uuid,uuid,text,text),public.restore_pilot_developer_reset(uuid,uuid,text),public.list_pilot_developer_events() to authenticated;
notify pgrst,'reload schema';
commit;
