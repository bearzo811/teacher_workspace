import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
import {defaultRewardRules} from '../lib/reward-rules';
import {validClassExport,type ClassExport} from '../lib/class-export';
import {verifyIsolatedExport} from '../scripts/isolated-export-verifier';
import {createBackupKey} from '../lib/encrypted-backup.server';
import {runDailyClassBackup,type DailyBackupStore} from '../lib/daily-backup.server';
test('upgrading an occupied revision-43 classroom preserves business values and leaves deductions off',async()=>{
 const db=new PGlite(),teacher='74000000-0000-4000-8000-000000000001';
 try{
  await db.exec(`create role anon;create role authenticated;create schema auth;
   create table auth.users(id uuid primary key,email_confirmed_at timestamptz);create table auth.identities(user_id uuid,provider text);
   create function auth.uid() returns uuid language sql as 'select (nullif(current_setting(''request.jwt.claims'',true),'''')::jsonb->>''sub'')::uuid';
   create function auth.jwt() returns jsonb language sql as 'select coalesce(nullif(current_setting(''request.jwt.claims'',true),''''),''{}'')::jsonb';grant usage on schema auth to authenticated;
   insert into auth.users values('${teacher}',now());insert into auth.identities values('${teacher}','google');`);
  const directory=new URL('../supabase/migrations/',import.meta.url);
  const readinessSql=await readFile(new URL('../supabase/checks/capability-readiness.sql',import.meta.url),'utf8');
  for(const file of (await readdir(directory)).filter(f=>/^\d{4}_.*\.sql$/.test(f)&&f.slice(0,4)<='0043'&&!f.startsWith('0021_')).sort())await db.exec(await readFile(new URL(file,directory),'utf8'));
  const login=async()=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:teacher,app_metadata:{provider:'google'}})]);await db.exec('set role authenticated');};
  await login();await db.query('select register_pilot_teacher()');
  const room=(await db.query<{id:string}>("select create_pilot_class_with_modules('既有資料升級班',array['homework','rewards']) id")).rows[0].id;
  const students:string[]=[];for(let i=1;i<=3;i++)students.push((await db.query<{id:string}>('select add_pilot_student($1,$2,$3) id',[room,i,`虛構學生${i}`])).rows[0].id);
  const term=(await db.query<{id:string}>("select create_pilot_term($1,'既有學期','2026-09-01','2027-01-20') id",[room])).rows[0].id;
  const next=(await db.query<{id:string}>("select create_pilot_term($1,'未啟用學期','2027-02-01','2027-06-30') id",[room])).rows[0].id;
  const book=(await db.query<{id:string}>("select save_pilot_workbook($1,null,'國語','習作') id",[room])).rows[0].id;
  const work=(await db.query<{id:string}>("select save_pilot_assignment($1,$2,'2026-11-30',null,$3,'12–15',true,false) id",[room,term,book])).rows[0].id;
  for(const [i,status] of ['pending','correction','completed'].entries())await db.query('select set_pilot_homework_check($1,$2,$3,$4)',[room,work,students[i],status]);
  await db.query("select set_pilot_attendance($1,$2,'2026-11-30',true)",[room,students[1]]);
  await db.query('select save_pilot_reward_rules($1,$2,0)',[room,JSON.stringify(defaultRewardRules)]);
  await db.query("select adjust_pilot_rewards($1,$2,gen_random_uuid(),7,4,'既有帳本')",[room,students[0]]);
  await db.query('select archive_pilot_student($1)',[students[2]]);
  // Capture actual columns, not just counts: migration may add columns but must
  // leave all pre-existing values and rows byte-for-byte equivalent in JSONB.
  await db.exec('reset role');
  const beforeReadiness=await db.query<{capability:string;database_ready:boolean}>(readinessSql);assert.ok(beforeReadiness.rows.every(r=>!r.database_ready),'old installation must not look ready');
  const tables=['pilot_classes','pilot_students','pilot_terms','pilot_workbooks','pilot_assignments','pilot_homework_checks','pilot_attendance','pilot_reward_ledger','pilot_reward_balances','pilot_reward_rules'];
  const original=new Map<string,{columns:string[];rows:unknown[]}>();
  for(const table of tables){
   const columns=(await db.query<{column_name:string}>("select column_name from information_schema.columns where table_schema='public' and table_name=$1 order by ordinal_position",[table])).rows.map(r=>r.column_name);
   original.set(table,{columns,rows:(await db.query(`select to_jsonb(t) value from (select ${columns.map(c=>'"'+c+'"').join(',')} from public.${table}) t order by to_jsonb(t)::text`)).rows});
  }
  await db.exec(await readFile(new URL('0044_homework_overdue.sql',directory),'utf8'));
  await db.exec(await readFile(new URL('0046_term_switch_guard.sql',directory),'utf8'));
  const functionMetaSql="select p.oid,p.proacl::text,p.prosecdef,p.proconfig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','pilot_private') order by p.oid";
  const functionMetaBefore=(await db.query(functionMetaSql)).rows;
  const conflictPatch=await readFile(new URL('0047_version_conflict_http.sql',directory),'utf8');
  await db.exec(conflictPatch);await db.exec(conflictPatch);
  assert.deepEqual((await db.query(functionMetaSql)).rows,functionMetaBefore,'conflict patch retains ownership scope, grants and function identities');
  assert.equal((await db.query("select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','pilot_private') and p.prosrc like '%errcode=''40001''%'")).rows.length,0,'no business conflict may trigger serialization retries');
  const afterReadiness=await db.query<{capability:string;database_ready:boolean}>(readinessSql);assert.equal(afterReadiness.rows.length,2);assert.ok(afterReadiness.rows.every(r=>r.database_ready),'installed capabilities and grants must match the rollout contract');
  for(const [table,{columns,rows}] of original)assert.deepEqual((await db.query(`select to_jsonb(t) value from (select ${columns.map(c=>'"'+c+'"').join(',')} from public.${table}) t order by to_jsonb(t)::text`)).rows,rows,table);
  assert.deepEqual((await db.query<{status:string}>('select status from pilot_homework_check_history order by status')).rows,[{status:'completed'},{status:'correction'},{status:'pending'}]);
  for(const table of ['pilot_homework_overdue_settings','pilot_homework_overdue_entries','pilot_homework_overdue_runs'])assert.equal((await db.query(`select * from ${table}`)).rows.length,0,table);
  await db.query('select pilot_private.run_homework_overdue()');
  assert.equal((await db.query('select * from pilot_homework_overdue_entries')).rows.length,0,'migration never opts a class into deductions');
  await login();
  const snapshot=(await db.query<{value:ClassExport}>('select export_pilot_class($1) value',[room])).rows[0].value;
  assert.ok(validClassExport(snapshot,room));assert.equal(JSON.parse(snapshot.payload).schema_revision,44);
  const restored=await verifyIsolatedExport(snapshot,room);assert.equal(restored.businessDataMatches,true);assert.equal(restored.restoresLoginAccess,false);
  const backupKey=createBackupKey(),objects=new Map<string,string>();
  const backupStore:DailyBackupStore={read:async p=>objects.get(p)??null,create:async(p,v)=>{if(objects.has(p))return false;objects.set(p,v);return true;}};
  try{
   const daily={classId:room,day:'2026-12-01',currentKey:backupKey,findKey:()=>backupKey,source:async()=>snapshot,store:backupStore,verifyRestore:verifyIsolatedExport};
   assert.equal((await runDailyClassBackup(daily)).status,'stored');
   assert.equal((await runDailyClassBackup({...daily,source:async()=>{throw new Error('must not export twice');}})).status,'already-complete');
   assert.equal(objects.size,2);
  }finally{backupKey.fill(0);}
  const context=(await db.query<{value:{version:string;active_term:string}}>('select get_pilot_term_switch_context($1) value',[room])).rows[0].value;assert.equal(context.active_term,term);
  await db.query('select activate_pilot_term_checked($1,$2)',[next,context.version]);
  await assert.rejects(db.query('select activate_pilot_term_checked($1,$2)',[term,context.version]),{code:'PT409'});
  await assert.rejects(db.query("select save_pilot_display_settings($1,22,array['contact'],99)",[room]),{code:'PT409'});
  const paused=await db.query('select deleted_at from pilot_classes where id=$1',[room]);assert.deepEqual(paused.rows,[{deleted_at:null}]);
  await assert.rejects(db.query("select change_pilot_class_state($1,'pause','2026-01-01T00:00:00Z',gen_random_uuid(),'測試過期')",[room]),{code:'PT409'});
  assert.deepEqual((await db.query('select deleted_at from pilot_classes where id=$1',[room])).rows,paused.rows);
  await assert.rejects(db.query('select activate_pilot_term($1)',[term]),/permission denied/i);
  // Worker capability is installed disabled: neither a teacher nor an anonymous
  // caller can obtain a source snapshot just by knowing a class identifier.
  await db.exec('reset role');
  await db.exec(await readFile(new URL('0048_daily_backup_worker.sql',directory),'utf8'));
  await db.exec("create or replace function pilot_private.backup_now() returns timestamptz language sql stable set search_path='' as $$select '2026-12-01T16:05:00Z'::timestamptz$$");
  for(const role of ['anon','authenticated']){
   await db.exec(`set role ${role}`);
   await assert.rejects(db.query('select claim_pilot_daily_backup()'),{code:'42501'});
   await assert.rejects(db.query('select * from pilot_private.daily_backup_jobs'),{code:'42501'});
   await assert.rejects(db.query('select pilot_private.backup_class_export($1)',[room]),{code:'42501'});
   await db.exec('reset role');
  }
  const workerKey='ab'.repeat(32),workerHash=createHash('sha256').update(workerKey).digest('hex');
  await db.query('insert into pilot_private.daily_backup_config(singleton,enabled,key_hash) values(true,false,$1)',[workerHash]);
  await db.query("select set_config('request.headers',$1,false)",[JSON.stringify({'x-pilot-backup-key':workerKey})]);
  await db.exec('set role anon');await assert.rejects(db.query('select claim_pilot_daily_backup()'),{code:'42501'});await db.exec('reset role');
  await db.exec('update pilot_private.daily_backup_config set enabled=true');
  await db.query("select set_config('request.headers',$1,false)",[JSON.stringify({'x-pilot-backup-key':'cd'.repeat(32)})]);
  await db.exec('set role anon');await assert.rejects(db.query('select claim_pilot_daily_backup()'),{code:'42501'});await db.exec('reset role');
  await db.query("select set_config('request.headers',$1,false)",[JSON.stringify({'x-pilot-backup-key':workerKey})]);
  await db.exec('set role anon');
  type Claim={class_id:string;day:string;lease_id:string;export:ClassExport};
  const claim=(await db.query<{value:Claim}>('select claim_pilot_daily_backup() value')).rows[0].value;
  assert.equal(claim.class_id,room);assert.equal(claim.day,'2026-12-02','worker uses Taiwan calendar date');
  assert.ok(validClassExport(claim.export,room));
  assert.equal((await verifyIsolatedExport(claim.export,room)).businessDataMatches,true,'worker export really restores');
  assert.equal((await db.query<{value:null}>('select claim_pilot_daily_backup() value')).rows[0].value,null,'live lease cannot be claimed twice');
  await assert.rejects(db.query("select finish_pilot_daily_backup($1,$2,$3,true,null,null,null)",[room,claim.day,claim.lease_id]),{code:'23514'});
  assert.equal((await db.query<{value:boolean}>("select finish_pilot_daily_backup($1,$2,gen_random_uuid(),false,null,null,'storage') value",[room,claim.day])).rows[0].value,false,'stale lease cannot finish another worker');
  await db.query("select finish_pilot_daily_backup($1,$2,$3,false,null,null,'storage')",[room,claim.day,claim.lease_id]);
  const retry=(await db.query<{value:Claim}>('select claim_pilot_daily_backup() value')).rows[0].value;
  assert.notEqual(retry.lease_id,claim.lease_id);
  await db.query('select finish_pilot_daily_backup($1,$2,$3,true,$4,123,null)',[room,retry.day,retry.lease_id,'ef'.repeat(32)]);
  assert.equal((await db.query<{value:null}>('select claim_pilot_daily_backup() value')).rows[0].value,null,'successful day is immutable');
  const summary=(await db.query<{value:{success:number;total:number;pending:number}}>('select get_pilot_daily_backup_run() value')).rows[0].value;
  assert.equal(summary.success,1);assert.equal(summary.total,1);assert.equal(summary.pending,0);
  await db.exec('reset role');await login();
  const status=(await db.query<{value:Record<string,unknown>[]}>('select get_pilot_class_backup_status($1) value',[room])).rows[0].value;
  assert.equal(status.length,1);assert.equal(status[0].status,'success');assert.equal(status[0].attempts,2);
  assert.ok(!('lease_id' in status[0])&&!('ciphertext_sha256' in status[0]));
  await assert.rejects(db.query('select get_pilot_class_backup_status(gen_random_uuid())'),{code:'42501'});
  await db.exec('reset role');
  await db.exec("update pilot_private.daily_backup_jobs set day='2026-12-01'");
  await db.exec('set role anon');
  for(let attempt=1;attempt<=3;attempt++){
   const failed=(await db.query<{value:Claim}>('select claim_pilot_daily_backup() value')).rows[0].value;
   await db.query("select finish_pilot_daily_backup($1,$2,$3,false,null,null,'restore')",[room,failed.day,failed.lease_id]);
  }
  assert.equal((await db.query<{value:null}>('select claim_pilot_daily_backup() value')).rows[0].value,null,'failed worker stops after three attempts');
 }finally{await db.close();}
});
