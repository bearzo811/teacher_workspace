import test from 'node:test';
import assert from 'node:assert/strict';
import {effectiveHomework,validHomeworkExtension,type HomeworkException} from '../lib/homework-exceptions';
test('individual exceptions never change another student or the original assignment',()=>{
 const a={id:'a',due_day:'2026-12-11'},rules:HomeworkException[]=[{assignment_id:'a',student_id:'s1',kind:'exempt',due_day:null,version:1},{assignment_id:'a',student_id:'s2',kind:'extended',due_day:'2026-12-14',version:2}];
 assert.deepEqual(effectiveHomework(a,'s1',rules),{exempt:true,due_day:'2026-12-11',version:1});
 assert.deepEqual(effectiveHomework(a,'s2',rules),{exempt:false,due_day:'2026-12-14',version:2});
 assert.deepEqual(effectiveHomework(a,'s3',rules),{exempt:false,due_day:'2026-12-11',version:0});
 assert.equal(a.due_day,'2026-12-11');
 rules[1]={...rules[1],kind:'normal',due_day:null,version:3};assert.equal(effectiveHomework(a,'s2',rules).due_day,a.due_day);
});
test('extension accepts later dates across weekends but rejects earlier, equal or malformed dates',()=>{
 assert.equal(validHomeworkExtension('2026-12-11','2026-12-14'),true);
 for(const day of ['2026-12-11','2026-12-10','2026-13-01',''])assert.equal(validHomeworkExtension('2026-12-11',day),false);
});

import {randomUUID} from 'node:crypto';
import {testDatabase} from './helpers/database';
import {defaultRewardRules} from '../lib/reward-rules';
import {studentWork} from '../lib/debts';
import {workbookProgress} from '../lib/workbook-progress';
import {verifyIsolatedExport} from '../scripts/isolated-export-verifier';
import type {ClassExport} from '../lib/class-export';
test('teacher, display, rewards, penalties and isolated backup agree on personal arrangements',async()=>{
 const {db,teacher,login}=await testDatabase('0068'),owner=randomUUID(),other=randomUUID(),token='e'.repeat(64);
 try{
 await db.exec("create or replace function pilot_private.reward_today() returns date language sql stable as $$select date '2026-12-11'$$;create or replace function pilot_private.homework_overdue_now() returns timestamptz language sql stable as $$select timestamptz '2026-12-10 00:10:00+08'$$");await teacher(owner);const room=(await db.query<{id:string}>("select create_pilot_class_with_modules('虛構安排班',array['homework','rewards','shop','backpack']) id")).rows[0].id;
 const ids:string[]=[];for(let i=1;i<=3;i++)ids.push((await db.query<{id:string}>('select add_pilot_student($1,$2,$3) id',[room,i,`測試${i}`])).rows[0].id);
 const [a,b,c]=ids;
 const term=(await db.query<{id:string}>("select create_pilot_term($1,'測試學期','2026-12-01','2027-01-20') id",[room])).rows[0].id;
 const book=(await db.query<{id:string}>("select save_pilot_workbook($1,null,'國語','習作') id",[room])).rows[0].id;
 const task=(await db.query<{id:string}>("select save_pilot_assignment($1,$2,'2026-12-10',null,$3,'第一單元',true,true) id",[room,term,book])).rows[0].id;
 await db.query('select save_pilot_reward_rules($1,$2,0)',[room,JSON.stringify({...defaultRewardRules,homework_on_time_coins:8,homework_late_coins:2})]);
 await db.query('select configure_pilot_homework_rewards($1,true)',[room]);await db.query('select configure_pilot_homework_overdue($1,true)',[room]);
 const arrange=(student:string,kind:string,day:string|null,version:number,note='測試備註')=>db.query<{v:number}>('select set_pilot_homework_exception($1,$2,$3,$4,$5,$6,$7) v',[room,task,student,kind,day,note,version]);
 assert.equal((await arrange(a,'exempt',null,0)).rows[0].v,1);assert.equal((await arrange(a,'exempt',null,0)).rows[0].v,1);
 assert.equal((await arrange(b,'extended','2026-12-14',0)).rows[0].v,1);
 await assert.rejects(arrange(b,'normal',null,0),/changed/i);await assert.rejects(arrange(c,'extended','2026-12-11',0),/Invalid arrangement/);await assert.rejects(arrange(c,'extended','2026-12-12',0),/Invalid arrangement/);
 await assert.rejects(db.query("select set_pilot_homework_check($1,$2,$3,'completed')",[room,task,a]),/exempt/i);
 const day=(await db.query<{v:any}>("select get_pilot_homework_day($1,'2026-12-14') v",[room])).rows[0].v;assert.equal(day.length,1);assert.equal(day[0].exceptions.length,2);
 const assignment={...day[0],blocks_break:true,blocks_shop:true,archived:false};
 assert.equal(studentWork([assignment],[],a,'2026-12-15').all.length,0);assert.equal(studentWork([assignment],[],b,'2026-12-11').all.length,0);assert.equal(studentWork([assignment],[],b,'2026-12-14').blocksShop,true);
 assert.deepEqual(workbookProgress(ids.map((id,i)=>({id,seat:i+1,name:'測試'})),[assignment],[],'2026-12-11').rows.map(r=>r.total),[0,0,1]);
 const eligibility=(student:string)=>db.query<{v:any}>('select get_pilot_shop_eligibility($1,$2) v',[room,student]);
 // Fixture students existed before the simulated due-day cutoff, independent of the host date.
 await db.exec('reset role');await db.query("update pilot_students set created_at=timestamptz '2026-12-10 00:10:00+08' where class_id=$1",[room]);await db.query("update pilot_homework_exceptions set updated_at=timestamptz '2026-12-10 00:10:00+08' where class_id=$1",[room]);await db.query("update pilot_homework_exception_history set updated_at=timestamptz '2026-12-10 00:10:00+08' where class_id=$1",[room]);await db.exec("create or replace function pilot_private.display_today() returns date language sql stable as $$select current_setting('test.day')::date$$;create or replace function pilot_private.shop_today() returns date language sql stable as $$select current_setting('test.day')::date$$;create or replace function pilot_private.reward_today() returns date language sql stable as $$select current_setting('test.day')::date$$;create or replace function pilot_private.homework_overdue_now() returns timestamptz language sql stable as $$select (current_setting('test.day')::date+time '00:10') at time zone 'Asia/Taipei'$$;");
 await db.query("select set_config('test.day','2026-12-11',false)");
 await db.query("insert into pilot_display_devices(id,class_id,name,code_expires_at,created_by,token_hash,paired_at,expires_at) values($1,$2,'測試白板',now(),$3,encode(sha256(convert_to($4,'UTF8')),'hex'),now(),now()+interval '1 day')",[randomUUID(),room,owner,token]);
 await login(owner);assert.equal((await eligibility(a)).rows[0].v.homework,0);assert.equal((await eligibility(b)).rows[0].v.homework,0);assert.equal((await eligibility(c)).rows[0].v.homework,1);
 await db.exec('reset role;set role anon');
 let contact=(await db.query<{v:any}>('select get_pilot_display_contact($1,null) v',[token])).rows[0].v;assert.deepEqual(contact.due[0].student_ids,[c]);assert.equal(JSON.stringify(contact).includes('測試備註'),false);
 await assert.rejects(arrange(a,'normal',null,1),/permission/i);
 await assert.rejects(db.query('select submit_pilot_display_homework($1,$2,$3,$4)',[token,b,task,randomUUID()]),/Today due/i);
 await assert.rejects(db.query('select submit_pilot_display_homework($1,$2,$3,$4)',[token,a,task,randomUUID()]),/Today due/i);
 const key=randomUUID();await db.query('select submit_pilot_display_homework($1,$2,$3,$4)',[token,c,task,key]);await db.query('select submit_pilot_display_homework($1,$2,$3,$4)',[token,c,task,key]);
 await login(owner);await db.query("select set_pilot_homework_check($1,$2,$3,'missing')",[room,task,c]);
 await db.exec('reset role');await db.query("select set_config('test.day','2026-12-12',false)");assert.equal((await db.query<{v:number}>('select pilot_private.settle_homework_overdue_class($1) v',[room])).rows[0].v,1);assert.deepEqual((await db.query<{student_id:string}>('select student_id from pilot_homework_overdue_entries')).rows.map(r=>r.student_id),[c]);
 await db.query("select set_config('test.day','2026-12-14',false)");await db.exec('set role anon');contact=(await db.query<{v:any}>('select get_pilot_display_contact($1,$2) v',[token,b])).rows[0].v;assert.deepEqual(contact.due[0].student_ids,[b]);
 await db.query('select submit_pilot_display_homework($1,$2,$3,$4)',[token,b,task,randomUUID()]);
 await login(owner);await db.query("select set_pilot_homework_check($1,$2,$3,'completed')",[room,task,b]);
 assert.equal(Number((await db.query<{coin_net:string}>('select coin_net from pilot_reward_balances where student_id=$1',[b])).rows[0].coin_net),8);
 await assert.rejects(arrange(b,'exempt',null,1),/Return completed/);
 await db.query("select set_pilot_homework_check($1,$2,$3,'missing')",[room,task,b]);assert.equal(Number((await db.query<{coin_net:string}>('select coin_net from pilot_reward_balances where student_id=$1',[b])).rows[0].coin_net),0);
 await db.exec('reset role');await db.query("select set_config('test.day','2026-12-15',false)");assert.equal((await db.query<{v:number}>('select pilot_private.settle_homework_overdue_class($1) v',[room])).rows[0].v,1);
 await login(owner);const exported=(await db.query<{v:ClassExport}>('select export_pilot_class($1) v',[room])).rows[0].v;assert.equal(JSON.parse(exported.payload).schema_revision,68);assert.equal((await verifyIsolatedExport(exported,room)).businessDataMatches,true);
 await teacher(other);assert.equal((await db.query('select * from pilot_homework_exceptions')).rows.length,0);await assert.rejects(arrange(a,'normal',null,1),/denied/i);
 await login(owner);assert.equal((await arrange(a,'normal',null,1)).rows[0].v,2);
 }finally{await db.close();}
});
