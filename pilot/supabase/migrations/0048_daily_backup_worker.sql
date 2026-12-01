-- Prepared capability; no secret, enabled worker or schedule is installed here.
begin;
create table pilot_private.daily_backup_config(
 singleton boolean primary key default true check(singleton),enabled boolean not null default false,
 key_hash text not null check(key_hash~'^[a-f0-9]{64}$')
);
create table pilot_private.daily_backup_jobs(
 class_id uuid not null references public.pilot_classes(id),day date not null,
 status text not null check(status in ('running','success','failed')),
 attempts integer not null check(attempts between 1 and 3),lease_id uuid not null,lease_until timestamptz not null,
 ciphertext_sha256 text,bytes integer,error_code text,finished_at timestamptz,
 primary key(class_id,day),
 check(ciphertext_sha256 is null or ciphertext_sha256~'^[a-f0-9]{64}$'),
 check(bytes is null or bytes between 1 and 16777216),
 check(error_code is null or error_code in ('configuration','source','storage','integrity','restore','capacity')),
 check((status='success')=(ciphertext_sha256 is not null and bytes is not null and finished_at is not null))
);
alter table pilot_private.daily_backup_config enable row level security;
alter table pilot_private.daily_backup_jobs enable row level security;
revoke all on pilot_private.daily_backup_config,pilot_private.daily_backup_jobs from public,anon,authenticated;
create function pilot_private.backup_now() returns timestamptz language sql stable set search_path='' as $$select now()$$;
create function pilot_private.require_backup_worker() returns void
language plpgsql security definer set search_path='' as $$
declare supplied text:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb->>'x-pilot-backup-key';
begin
 if supplied is null or supplied!~'^[a-f0-9]{64}$' or not exists(select 1 from pilot_private.daily_backup_config where singleton and enabled and key_hash=encode(sha256(convert_to(supplied,'UTF8')),'hex'))
 then raise exception 'Backup worker access denied' using errcode='42501'; end if;
end;$$;
create function pilot_private.backup_class_export(target_class uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare table_name text;parts text[]:=array[]::text[];snapshot jsonb;payload text;counts jsonb;export_id uuid:=gen_random_uuid();byte_count integer;
 tables text[]:=array[
 'pilot_students','pilot_terms','pilot_day_overrides','pilot_calendar_events','pilot_workbooks','pilot_contact_days','pilot_assignments','pilot_homework_checks',
 'pilot_attendance','pilot_routine_checks','pilot_passports','pilot_passport_checks','pilot_reading_checks','pilot_return_days','pilot_return_checks',
 'pilot_reward_balances','pilot_reward_ledger','pilot_reward_rules','pilot_reward_rule_history','pilot_routine_reward_settings','pilot_routine_reward_effects','pilot_routine_reward_entries',
 'pilot_reading_reward_settings','pilot_reading_reward_effects','pilot_reading_reward_entries','pilot_passport_reward_settings','pilot_passport_reward_effects','pilot_passport_reward_entries',
 'pilot_homework_reward_settings','pilot_homework_reward_effects','pilot_homework_reward_entries','pilot_passport_check_history','pilot_passport_overdue_settings','pilot_passport_overdue_runs','pilot_passport_overdue_entries',
 'pilot_shop_items','pilot_student_rewards','pilot_reward_history','pilot_shop_settings','pilot_shop_setting_history','pilot_purchase_receipts',
 'pilot_display_submissions','pilot_display_routine_receipts','pilot_display_learning_receipts','pilot_debt_preferences','pilot_display_settings','pilot_duty_plans','pilot_duty_assignments',
 'pilot_duty_covers','pilot_duty_cover_jobs','pilot_duty_cover_events','pilot_lunch_media','pilot_lunch_media_events','pilot_homework_check_history','pilot_homework_overdue_settings','pilot_homework_overdue_runs','pilot_homework_overdue_entries'];
begin
 perform 1 from public.pilot_classes c join public.pilot_teachers t on t.id=c.owner_id where c.id=target_class and c.deleted_at is null and t.active for update of c;
 if not found then raise exception 'Backup class unavailable' using errcode='42501'; end if;
 foreach table_name in array tables loop
  parts:=array_append(parts,format('select %L as name,coalesce((select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text) from public.%I t where %s),''[]''::jsonb) as data',table_name,table_name,case when table_name='pilot_day_overrides' then 't.term_id in (select id from public.pilot_terms where class_id=$1)' else 't.class_id=$1' end));
 end loop;
 execute 'select jsonb_build_object(''format'',''teacher-pilot-class-export/1'',''schema_revision'',44,''export_id'',$2,''generated_at'',now(),''class'',(select to_jsonb(c)-''owner_id'' from public.pilot_classes c where id=$1),''tables'',(select jsonb_object_agg(name,data) from ('||array_to_string(parts,' union all ')||') s))' into snapshot using target_class,export_id;
 payload:=snapshot::text;byte_count:=octet_length(payload);
 select jsonb_object_agg(key,jsonb_array_length(value)) into counts from jsonb_each(snapshot->'tables');
 if byte_count>3145728 or (select sum(value::integer) from jsonb_each_text(counts))>50000 then raise exception 'Backup capacity exceeded' using errcode='PT413'; end if;
 return jsonb_build_object('id',export_id,'payload',payload,'sha256',encode(sha256(convert_to(payload,'UTF8')),'hex'),'bytes',byte_count,'counts',counts);
end;$$;
create function public.claim_pilot_daily_backup() returns jsonb
language plpgsql security definer set search_path='' as $$
declare today date:=timezone('Asia/Taipei',pilot_private.backup_now())::date;room uuid;job pilot_private.daily_backup_jobs%rowtype;bundle jsonb;token uuid:=gen_random_uuid();
begin
 perform pilot_private.require_backup_worker();
 -- Serialize the small claim transaction; actual upload/restore runs outside it.
 perform pg_advisory_xact_lock(hashtextextended('pilot-daily-backup-claim',0));
 select c.id into room from public.pilot_classes c join public.pilot_teachers t on t.id=c.owner_id
 left join pilot_private.daily_backup_jobs j on j.class_id=c.id and j.day=today
 where c.deleted_at is null and t.active and (j.class_id is null or (j.status<>'success' and j.attempts<3 and (j.status='failed' or j.lease_until<=pilot_private.backup_now())))
 order by coalesce(j.attempts,0),c.id limit 1;
 if room is null then return null; end if;
 -- Lock ordering is class first, consistent with teacher mutations.
 perform 1 from public.pilot_classes where id=room for update;
 insert into pilot_private.daily_backup_jobs(class_id,day,status,attempts,lease_id,lease_until)
 values(room,today,'running',1,token,pilot_private.backup_now()+interval '10 minutes')
 on conflict(class_id,day) do update set status='running',attempts=daily_backup_jobs.attempts+1,lease_id=excluded.lease_id,lease_until=excluded.lease_until,error_code=null,finished_at=null;
 begin
  bundle:=pilot_private.backup_class_export(room);
 exception when others then
  update pilot_private.daily_backup_jobs set status='failed',error_code=case when sqlstate='PT413' then 'capacity' else 'source' end,finished_at=pilot_private.backup_now() where class_id=room and day=today;
  return jsonb_build_object('class_id',room,'day',today,'lease_id',token,'error_code',case when sqlstate='PT413' then 'capacity' else 'source' end);
 end;
 return jsonb_build_object('class_id',room,'day',today,'lease_id',token,'export',bundle);
end;$$;
create function public.finish_pilot_daily_backup(target_class uuid,target_day date,expected_lease uuid,succeeded boolean,cipher_digest text,cipher_bytes integer,failure_code text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 perform pilot_private.require_backup_worker();
 if succeeded is null or (succeeded and (cipher_digest is null or cipher_digest!~'^[a-f0-9]{64}$' or cipher_bytes is null or cipher_bytes not between 1 and 16777216 or failure_code is not null))
 or (not succeeded and (cipher_digest is not null or cipher_bytes is not null or failure_code is null or failure_code not in ('configuration','source','storage','integrity','restore','capacity')))
 then raise exception 'Invalid backup result' using errcode='23514'; end if;
 update pilot_private.daily_backup_jobs set status=case when succeeded then 'success' else 'failed' end,ciphertext_sha256=cipher_digest,bytes=cipher_bytes,error_code=failure_code,finished_at=pilot_private.backup_now()
 where class_id=target_class and day=target_day and lease_id=expected_lease and status='running';
 return found;
end;$$;
create function public.get_pilot_daily_backup_run() returns jsonb
language plpgsql security definer set search_path='' as $$
declare today date:=timezone('Asia/Taipei',pilot_private.backup_now())::date;
begin
 perform pilot_private.require_backup_worker();
 return (select jsonb_build_object('day',today,'total',count(*),'success',count(*) filter(where j.status='success'),'failed',count(*) filter(where j.status='failed'),'running',count(*) filter(where j.status='running'),'pending',count(*) filter(where j.class_id is null))
 from public.pilot_classes c join public.pilot_teachers t on t.id=c.owner_id left join pilot_private.daily_backup_jobs j on j.class_id=c.id and j.day=today where c.deleted_at is null and t.active);
end;$$;
create function public.get_pilot_class_backup_status(target_class uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare teacher uuid:=pilot_private.require_teacher();
begin
 perform 1 from public.pilot_classes where id=target_class and owner_id=teacher and deleted_at is null;
 if not found then raise exception 'Backup class access denied' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(to_jsonb(j) order by day desc) from (select day,status,attempts,bytes,error_code,finished_at from pilot_private.daily_backup_jobs where class_id=target_class order by day desc limit 30) j),'[]'::jsonb);
end;$$;
revoke all on function pilot_private.backup_now(),pilot_private.require_backup_worker(),pilot_private.backup_class_export(uuid) from public,anon,authenticated;
revoke all on function public.claim_pilot_daily_backup(),public.finish_pilot_daily_backup(uuid,date,uuid,boolean,text,integer,text),public.get_pilot_daily_backup_run(),public.get_pilot_class_backup_status(uuid) from public,anon,authenticated;
grant execute on function public.claim_pilot_daily_backup(),public.finish_pilot_daily_backup(uuid,date,uuid,boolean,text,integer,text),public.get_pilot_daily_backup_run() to anon,authenticated;
grant execute on function public.get_pilot_class_backup_status(uuid) to authenticated;
commit;
