import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
import {testDatabase} from './helpers/database';
import {defaultRewardRules} from '../lib/reward-rules';
import {passportStatus,passportProgress} from '../lib/passports';
import {verifyIsolatedExport} from '../scripts/isolated-export-verifier';
import type {ClassExport} from '../lib/class-export';
const require=createRequire(import.meta.url);
require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};};
const {PassportReview}=require('../app/workspace/passports/review');
test('passport binary overview shows one plan, one student row, weekly and individual completion without a third state',()=>{
 const plans=[{id:'p',name:'<國語>',first_week:3,last_week:4,archived:false},{id:'q',name:'自訂任務',first_week:3,last_week:4,archived:true}];
 const props={classId:'c',plans,students:[{id:'s',seat:1,name:'學生'}],checks:[{passport_id:'p',student_id:'s',week:3,completed:false,missing_parent:true},{passport_id:'p',student_id:'s',week:4,completed:true}],current:3,preview:true};
 const html=renderToStaticMarkup(<PassportReview {...props}/>);
 assert.equal((html.match(/<table/g)??[]).length,1);assert.equal((html.match(/scope="row"/g)??[]).length,1);assert.match(html,/&lt;國語&gt;/);assert.doesNotMatch(html,/缺家長|aria-expanded|選擇狀態/);assert.match(html,/50%/);assert.doesNotMatch(html,/<progress/);assert.doesNotMatch(html.match(/<thead>[\s\S]*?<\/thead>/)?.[0]??'',/\d+\/\d+/);assert.match(html,/整本完成度/);assert.match(html,/本週 W/);assert.equal((html.match(/role="checkbox"/g)??[]).length,2);assert.match(html,/aria-checked="false"/);assert.match(html,/aria-checked="true"/);
 const archived=renderToStaticMarkup(<PassportReview {...props} plans={[plans[1]]}/>);assert.doesNotMatch(archived,/role="checkbox"/);
 assert.equal(passportStatus(undefined),'not_started');
});
test('passport completion counts configured valid weeks, separates plans, ignores removed students and duplicate records',()=>{
 const plan={id:'p',first_week:3,last_week:5},students=[{id:'s'},{id:'t'}];
 const checks=[{passport_id:'p',student_id:'s',week:3,completed:true},{passport_id:'p',student_id:'s',week:3,completed:true},{passport_id:'p',student_id:'s',week:5,completed:true},{passport_id:'p',student_id:'t',week:3,completed:false},{passport_id:'q',student_id:'t',week:3,completed:true},{passport_id:'p',student_id:'gone',week:3,completed:true}];
 const result=passportProgress(plan,students,checks,3);assert.deepEqual(result.current,{done:1,total:2});assert.deepEqual(result.students[0],{id:'s',done:2,total:3,percent:67});assert.equal(result.students[1].percent,0);assert.equal(passportProgress(plan,students,checks,2).current,null);assert.equal(passportProgress(plan,students,checks,3,4).students[0].percent,50);assert.equal(passportProgress(plan,students,checks,3,2).students[0].percent,0);
});
test('binary checkpoint preserves checks and rewards, exposes no third-state API and restores exports',async()=>{
 const {db,teacher,login}=await testDatabase('0054'),owner=randomUUID();
 try{
  await teacher(owner);
  const room=(await db.query<{id:string}>("select create_pilot_class_with_modules('兩態測試',array['passport','rewards']) id")).rows[0].id;
  const student=(await db.query<{id:string}>("select add_pilot_student($1,1,'虛構學生') id",[room])).rows[0].id;
  const term=(await db.query<{id:string}>("select create_pilot_term($1,'學期','2026-08-31','2027-01-20') id",[room])).rows[0].id;
  const plan=(await db.query<{id:string}>("select create_pilot_passport($1,$2,'護照',3,4) id",[room,term])).rows[0].id;
  await db.query('select set_pilot_passport_check($1,$2,$3,4,true)',[room,plan,student]);
  const before=(await db.query('select * from pilot_passport_checks where passport_id=$1',[plan])).rows;
  await db.exec('reset role');await db.exec(await readFile(new URL('../supabase/migrations/0055_passport_parent_status.sql',import.meta.url),'utf8'));await login(owner);
  assert.deepEqual((await db.query('select * from pilot_passport_checks where passport_id=$1',[plan])).rows,before);
  await db.exec('reset role');
  assert.equal((await db.query<{n:number}>("select count(*)::int n from information_schema.columns where table_schema='public' and table_name='pilot_passport_checks' and column_name='missing_parent'")).rows[0].n,0);
  assert.equal((await db.query<{n:number}>("select count(*)::int n from pg_proc where proname='set_pilot_passport_status'")).rows[0].n,0);
  await db.exec("create or replace function pilot_private.reward_today() returns date language sql stable as $$select date '2026-09-14'$$;");await login(owner);
  await db.query('select save_pilot_reward_rules($1,$2,0)',[room,JSON.stringify(defaultRewardRules)]);await db.query('select configure_pilot_passport_rewards($1,true)',[room]);
  const set=(complete:boolean)=>db.query('select set_pilot_passport_check($1,$2,$3,3,$4)',[room,plan,student,complete]);
  const balance=async()=> (await db.query('select coin_net,xp_total from pilot_reward_balances where class_id=$1 and student_id=$2',[room,student])).rows[0];
  await set(true);await set(true);assert.deepEqual(await balance(),{coin_net:8,xp_total:0});
  await set(false);assert.deepEqual(await balance(),{coin_net:0,xp_total:0});
  const exported=(await db.query<{v:ClassExport}>('select export_pilot_class($1) v',[room])).rows[0].v;
  assert.equal(JSON.parse(exported.payload).schema_revision,55);assert.equal((await verifyIsolatedExport(exported,room)).businessDataMatches,true);
 }finally{await db.close();}
});
