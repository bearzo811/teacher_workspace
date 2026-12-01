import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
import {defaultRewardRules} from '../lib/reward-rules';
import {verifyIsolatedExport} from '../scripts/isolated-export-verifier';
test('nonnegative coin migration forgives debt, caps actual charges, preserves retry identity and restores revision 49',async()=>{
 const db=new PGlite(),teacher=randomUUID();
 try {
  await db.exec(`create role anon;create role authenticated;create schema auth;
  create table auth.users(id uuid primary key,email_confirmed_at timestamptz);create table auth.identities(user_id uuid,provider text);
  create function auth.uid() returns uuid language sql as 'select (nullif(current_setting(''request.jwt.claims'',true),'''')::jsonb->>''sub'')::uuid';
  create function auth.jwt() returns jsonb language sql as 'select coalesce(nullif(current_setting(''request.jwt.claims'',true),''''),''{}'')::jsonb';grant usage on schema auth to authenticated;
  insert into auth.users values('${teacher}',now());insert into auth.identities values('${teacher}','google');`);
  const directory=new URL('../supabase/migrations/',import.meta.url);
  for(const file of (await readdir(directory)).filter(f=>/^\d{4}_.*\.sql$/.test(f)&&f.slice(0,4)<='0048'&&!/^00(21|45)_/.test(f)).sort()) await db.exec(await readFile(new URL(file,directory),'utf8'));
  const login=async()=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:teacher,app_metadata:{provider:'google'}})]);await db.exec('set role authenticated');};
  await login();await db.query('select register_pilot_teacher()');
  const room=(await db.query<{id:string}>("select create_pilot_class_with_modules('金幣隔離測試班',array['homework','rewards','reading','passport','routines']) id")).rows[0].id;
  const student=(await db.query<{id:string}>("select add_pilot_student($1,1,'虛構學生') id",[room])).rows[0].id;
  await db.query("select adjust_pilot_rewards($1,$2,gen_random_uuid(),-633,0,'舊負餘額')",[room,student]);
  await db.exec('reset role');await db.exec(await readFile(new URL('0049_nonnegative_coins.sql',directory),'utf8'));
  const balance=async()=>Number((await db.query<{coin_net:number}>('select coin_net from pilot_reward_balances where class_id=$1 and student_id=$2',[room,student])).rows[0].coin_net);
  assert.equal(await balance(),0);
  await login();
  const adjust=async(coins:number,key=randomUUID())=>db.query('select adjust_pilot_rewards($1,$2,$3,$4,0,$5)',[room,student,key,coins,'測試 '+key]);
  await adjust(2);const request=randomUUID();await adjust(-5,request);assert.equal(await balance(),0);
  let rows=(await db.query<{coin_delta:number;requested_coin_delta:number}>('select coin_delta,requested_coin_delta from pilot_reward_ledger where request_id=$1',[request])).rows;
  assert.deepEqual(rows,[{coin_delta:-2,requested_coin_delta:-5}]);
  await adjust(8);await adjust(-5,request);assert.equal(await balance(),8,'replay never collects an unpaid deduction');
  await adjust(-8);const zero=randomUUID();await adjust(-5,zero);assert.equal(await balance(),0);
  assert.deepEqual((await db.query('select coin_delta,requested_coin_delta from pilot_reward_ledger where request_id=$1',[zero])).rows,[{coin_delta:0,requested_coin_delta:-5}]);
  await adjust(8);await adjust(-5,zero);assert.equal(await balance(),8);
  assert.equal(Number((await db.query<{total:number}>('select sum(coin_delta) total from pilot_reward_ledger where class_id=$1 and student_id=$2',[room,student])).rows[0].total),8);
  // Exercise each real completion trigger after spending the reward.
  await db.exec('reset role');
  await db.exec("create or replace function pilot_private.reward_today() returns date language sql stable set search_path='' as $$ select date '2026-12-01' $$");
  await login();
  const term=(await db.query<{id:string}>("select create_pilot_term($1,'測試學期','2026-09-01','2027-01-20') id",[room])).rows[0].id;
  await db.query('select save_pilot_reward_rules($1,$2,0)',[room,JSON.stringify({...defaultRewardRules,homework_on_time_coins:8})]);
  for(const kind of ['routine','reading','passport','homework'])await db.query(`select configure_pilot_${kind}_rewards($1,true)`,[room]);
  const passport=(await db.query<{id:string}>("select create_pilot_passport($1,$2,'測試護照',3,20) id",[room,term])).rows[0].id;
  const book=(await db.query<{id:string}>("select save_pilot_workbook($1,null,'國語','習作') id",[room])).rows[0].id;
  const work=(await db.query<{id:string}>("select save_pilot_assignment($1,$2,'2026-11-30',null,$3,'12-15',true,true) id",[room,term,book])).rows[0].id;
  const changes=[
   (done:boolean)=>db.query("select set_pilot_routine_check($1,$2,$3,'2026-12-01','morning_cleaning',$4)",[room,term,student,done]),
   (done:boolean)=>db.query("select set_pilot_reading_check($1,$2,$3,'newspaper','2026-12-01',$4)",[room,term,student,done?'completed':'not_started']),
   (done:boolean)=>db.query('select set_pilot_passport_check($1,$2,$3,20,$4)',[room,passport,student,done]),
   (done:boolean)=>db.query('select set_pilot_homework_check($1,$2,$3,$4)',[room,work,student,done?'completed':'missing']),
  ];
  for(const complete of changes){
   await adjust(-10000);assert.equal(await balance(),0);
   await complete(true);const earned=await balance();assert.ok(earned>0);
   await adjust(-(earned-1));assert.equal(await balance(),1);
   await complete(false);assert.equal(await balance(),0,'cancelling spent reward cannot create debt');
   await complete(true);assert.equal(await balance(),1,'reactivation only restores what cancellation recovered');
   await complete(true);assert.equal(await balance(),1,'same status is idempotent');
  }
  await db.exec('reset role');
  const sums=await db.query<{actual:string;projected:string}>('select b.coin_net::text projected,sum(l.coin_delta)::text actual from pilot_reward_balances b join pilot_reward_ledger l using(class_id,student_id) group by b.class_id,b.student_id,b.coin_net');
  assert.ok(sums.rows.every(row=>row.actual===row.projected));
  await db.exec('set role anon');await assert.rejects(db.query('select adjust_pilot_rewards($1,$2,$3,8,0,\'拒絕匿名\')',[room,student,randomUUID()]),/permission denied/);
  await login();
  const snapshot=(await db.query<{value:any}>('select export_pilot_class($1) value',[room])).rows[0].value;
  assert.equal(JSON.parse(snapshot.payload).schema_revision,49);
  assert.equal((await verifyIsolatedExport(snapshot,room)).businessDataMatches,true);
 }finally{await db.close()}
});
