-- Six-digit pairing uses a server-only gateway and database-enforced limits.
-- Existing paired tokens and the legacy 128-bit code API are unchanged.
begin;
create table pilot_private.pairing_gateway(singleton boolean primary key default true check(singleton),enabled boolean not null default false,key_hash text not null check(key_hash~'^[a-f0-9]{64}$'));
create table pilot_private.pairing_buckets(bucket text primary key,started_at timestamptz not null,attempts integer not null check(attempts between 1 and 101));
alter table pilot_private.pairing_gateway enable row level security;
alter table pilot_private.pairing_buckets enable row level security;
revoke all on pilot_private.pairing_gateway,pilot_private.pairing_buckets from public,anon,authenticated;
create function pilot_private.pairing_now() returns timestamptz language sql volatile set search_path='' as $$select clock_timestamp()$$;
create function pilot_private.bump_pairing_bucket(target_bucket text,window_seconds integer,maximum integer) returns boolean language plpgsql security definer set search_path='' as $$
declare stamp timestamptz:=pilot_private.pairing_now();amount integer;
begin
 insert into pilot_private.pairing_buckets(bucket,started_at,attempts) values(target_bucket,stamp,1)
 on conflict(bucket) do update set started_at=case when pairing_buckets.started_at<=stamp-make_interval(secs=>window_seconds) then stamp else pairing_buckets.started_at end,
 attempts=case when pairing_buckets.started_at<=stamp-make_interval(secs=>window_seconds) then 1 else least(pairing_buckets.attempts+1,maximum+1) end returning attempts into amount;
 return amount<=maximum;
end $$;
create function public.create_pilot_display_pairing_short(target_class uuid,device_name text) returns jsonb language plpgsql security definer set search_path='' as $$
declare teacher uuid:=pilot_private.require_teacher();secret_hash text;code text;number bigint;result uuid;stamp timestamptz:=pilot_private.pairing_now();attempt integer;
begin
 select key_hash into secret_hash from pilot_private.pairing_gateway where singleton and enabled;
 if not found then raise exception 'Short pairing unavailable' using errcode='42501';end if;
 perform 1 from public.pilot_classes where id=target_class and owner_id=teacher and deleted_at is null for update;
 if not found then raise exception 'Display class access denied' using errcode='42501';end if;
 if device_name is null or char_length(btrim(device_name)) not between 1 and 60 then raise exception 'Device name required' using errcode='23514';end if;
 if (select count(*) from public.pilot_display_devices where class_id=target_class)>=200 then raise exception 'Device history limit reached' using errcode='23514';end if;
 if (select count(*) from public.pilot_display_devices where class_id=target_class and revoked_at is null and (expires_at>stamp or (token_hash is null and code_expires_at>stamp)))>=5 then raise exception 'Active device limit reached' using errcode='23514';end if;
 for attempt in 1..30 loop
  -- First 32 random bits of a v4 UUID; rejection sampling avoids modulo bias.
  number:=('x'||substr(replace(gen_random_uuid()::text,'-',''),1,8))::bit(32)::bigint;
  if number>=4294000000 then continue;end if;
  code:=lpad((number%1000000)::text,6,'0');
  begin
   insert into public.pilot_display_devices(class_id,name,code_hash,code_expires_at,created_by)
   values(target_class,btrim(device_name),encode(sha256(convert_to('six:'||code||':'||secret_hash,'UTF8')),'hex'),stamp+interval '10 minutes',teacher) returning id into result;
   return jsonb_build_object('device_id',result,'code',code,'expires_at',stamp+interval '10 minutes');
  exception when unique_violation then null;
  end;
 end loop;
 raise exception 'Pairing code capacity unavailable' using errcode='23514';
end $$;
create function public.pair_pilot_display_short(pairing_code text,client_hash text) returns jsonb language plpgsql security definer set search_path='' as $$
declare supplied text:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb->>'x-pilot-pairing-key';secret_hash text;candidate public.pilot_display_devices%rowtype;token text;stamp timestamptz;room_name text;
begin
 if supplied is null or supplied!~'^[a-f0-9]{64}$' then raise exception 'Pairing gateway access denied' using errcode='42501';end if;
 select key_hash into secret_hash from pilot_private.pairing_gateway where singleton and enabled and key_hash=encode(sha256(convert_to(supplied,'UTF8')),'hex');
 if not found or client_hash is null or client_hash!~'^[a-f0-9]{64}$' then raise exception 'Pairing gateway access denied' using errcode='42501';end if;
 -- Never raise after accounting: errors must commit the anti-guess counters.
 if not pilot_private.bump_pairing_bucket('global',60,100) then return jsonb_build_object('error','limited','retry_after',60);end if;
 stamp:=pilot_private.pairing_now();
 if exists(select 1 from pilot_private.pairing_buckets where bucket='ip:'||client_hash and attempts>=5 and started_at>stamp-interval '10 minutes') then return jsonb_build_object('error','limited','retry_after',600);end if;
 if pairing_code is not null and pairing_code~'^[0-9]{6}$' then
  select * into candidate from public.pilot_display_devices where code_hash=encode(sha256(convert_to('six:'||pairing_code||':'||secret_hash,'UTF8')),'hex');
  if found then
   select c.name into room_name from public.pilot_classes c join public.pilot_teachers t on t.id=c.owner_id where c.id=candidate.class_id and c.deleted_at is null and t.active for update of c;
   if found then
    select * into candidate from public.pilot_display_devices where id=candidate.id for update;
    stamp:=pilot_private.pairing_now();
    if candidate.code_hash=encode(sha256(convert_to('six:'||pairing_code||':'||secret_hash,'UTF8')),'hex') and candidate.code_expires_at>stamp and candidate.revoked_at is null and candidate.token_hash is null then
     token:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
     update public.pilot_display_devices set code_hash=null,token_hash=encode(sha256(convert_to(token,'UTF8')),'hex'),paired_at=stamp,expires_at=stamp+interval '90 days' where id=candidate.id;
     return jsonb_build_object('token',token,'expires_at',stamp+interval '90 days','class_name',room_name);
    end if;
   end if;
  end if;
 end if;
 perform pilot_private.bump_pairing_bucket('ip:'||client_hash,600,5);
 delete from pilot_private.pairing_buckets where started_at<stamp-interval '1 day';
 return jsonb_build_object('error','invalid');
end $$;
revoke all on function pilot_private.pairing_now(),pilot_private.bump_pairing_bucket(text,integer,integer),public.create_pilot_display_pairing_short(uuid,text),public.pair_pilot_display_short(text,text) from public,anon,authenticated;
grant execute on function public.create_pilot_display_pairing_short(uuid,text) to authenticated;
-- Publishable key alone cannot use this endpoint: the private gateway is mandatory.
grant execute on function public.pair_pilot_display_short(text,text) to anon,authenticated;
notify pgrst,'reload schema';
commit;
