import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {testDatabase} from './helpers/database';
import {defaultRewardRules} from '../lib/reward-rules';
import {verifyIsolatedExport} from '../scripts/isolated-export-verifier';
for(const revision of ['0056','0063','0086'])test(`revision ${revision}: owed work assignment, noon settlement and export restore`,async()=>{
 const {db,teacher,login}=await testDatabase(revision),owner=randomUUID(),other=randomUUID();
 try{
 await teacher(owner);const room=(await db.query<{id:string}>("select create_pilot_class_with_modules('代班自動測試',array['duty','routines','rewards']) id")).rows[0].id;
 const roster=[] as {id:string;seat:number;name:string}[];for(let i=1;i<=3;i++){const s=(await db.query<{id:string}>('select add_pilot_student($1,$2,$3) id',[room,i,`學生${i}`])).rows[0].id;roster.push({id:s,seat:i,name:`學生${i}`});}
 const [a,b,c]=roster.map(s=>s.id),term=(await db.query<{id:string}>("select create_pilot_term($1,'短學期','2026-12-01','2026-12-04') id",[room])).rows[0].id;
 const jobs=[{id:'sweep',name:'掃地',group:'值日',slots:1,weight:1,exclusive:false},{id:'board',name:'擦黑板',group:'值日',slots:1,weight:1,exclusive:false}];
 const schedule=[1,2,3,4].flatMap(day=>jobs.map((job,i)=>({day:`2026-12-0${day}`,job_id:job.id,slot:1,student_id:day===1?(i===0?a:b):(i===0?b:c)})));
 await db.query('select publish_pilot_duty_plan($1,$2,$3,$4,$5,$6,0,$7)',[room,term,'2026-12-01',JSON.stringify(jobs),JSON.stringify(schedule),JSON.stringify(roster),randomUUID()]);
 await db.exec('reset role');await db.exec("create or replace function pilot_private.display_today() returns date language sql stable set search_path='' as $$select date '2026-12-02'$$");
 const device=randomUUID(),firstCover=randomUUID();await db.query("insert into pilot_display_devices(id,class_id,name,code_expires_at,created_by) values($1,$2,'假白板',now(),$3)",[device,room,owner]);
 const origin=(await db.query<{id:string}>("select id from pilot_duty_assignments where class_id=$1 and day='2026-12-01' and job_id='sweep'",[room])).rows[0].id;
 await db.query("insert into pilot_duty_covers(id,class_id,term_id,day,absent_student_id,helper_student_id,device_id,coins,request_id) values($1,$2,$3,'2026-12-01',$4,$5,$6,0,$7)",[firstCover,room,term,a,b,device,randomUUID()]);await db.query('insert into pilot_duty_cover_jobs values($1,$2,$3)',[room,firstCover,origin]);
 await login(owner);await db.query("select review_pilot_duty_cover($1,$2,1,'approve',$3)",[room,firstCover,randomUUID()]);
 await db.exec('reset role');const secondCover=randomUUID(),secondOrigin=(await db.query<{id:string}>("select id from pilot_duty_assignments where class_id=$1 and day='2026-12-01' and job_id='board'",[room])).rows[0].id;
 await db.query("insert into pilot_duty_covers(id,class_id,term_id,day,absent_student_id,helper_student_id,device_id,coins,request_id) values($1,$2,$3,'2026-12-01',$4,$5,$6,0,$7)",[secondCover,room,term,b,c,device,randomUUID()]);await db.query('insert into pilot_duty_cover_jobs values($1,$2,$3)',[room,secondCover,secondOrigin]);await login(owner);await db.query("select review_pilot_duty_cover($1,$2,1,'approve',$3)",[room,secondCover,randomUUID()]);
 await db.exec('reset role');await db.query("update pilot_duty_makeups set created_at=case when cover_id=$1 then '2026-12-01 08:00Z'::timestamptz else '2026-12-01 09:00Z'::timestamptz end where class_id=$2",[firstCover,room]);await login(owner);
 await db.query("select set_pilot_attendance($1,$2,'2026-12-02',true)",[room,c]);
 assert.equal((await db.query<{n:number}>("select count(*)::int n from pilot_duty_covers where source='repayment'")).rows[0].n,0,'install alone does not activate');
 await db.query('select configure_pilot_duty_automation($1,true)',[room]);
 const auto=(await db.query<any>("select * from pilot_duty_covers where source='repayment'")).rows[0];assert.equal(auto.helper_student_id,a);assert.equal(auto.absent_student_id,c);assert.equal(auto.coins,0);
 const autoJob=(await db.query<{job_name:string}>('select a.job_name from pilot_duty_cover_jobs j join pilot_duty_assignments a on a.id=j.assignment_id where j.cover_id=$1',[auto.id])).rows[0];assert.equal(autoJob.job_name,'擦黑板','different task may repay');
 await db.query('select run_pilot_duty_automation($1)',[room]);assert.equal((await db.query<{n:number}>("select count(*)::int n from pilot_duty_covers where source='repayment'")).rows[0].n,1);
 await db.query("select set_pilot_routine_check($1,$2,$3,'2026-12-02','lunch_brushing',true)",[room,term,a]);assert.equal((await db.query<{status:string}>('select status from pilot_duty_covers where id=$1',[auto.id])).rows[0].status,'claimed');
 await db.query("select set_pilot_routine_check($1,$2,$3,'2026-12-02','noon_cleaning',true)",[room,term,a]);await db.query('select run_pilot_duty_automation($1)',[room]);
 assert.equal((await db.query<{status:string}>('select status from pilot_duty_covers where id=$1',[auto.id])).rows[0].status,'approved');assert.equal((await db.query<{status:string}>('select status from pilot_duty_makeups where id=$1',[auto.repayment_makeup_id])).rows[0].status,'completed');
 assert.equal((await db.query<{n:number}>('select count(*)::int n from pilot_reward_ledger where class_id=$1',[room])).rows[0].n,0);
 await db.query('select save_pilot_reward_rules($1,$2,0)',[room,JSON.stringify(defaultRewardRules)]);
 await db.query("select set_pilot_attendance($1,$2,'2026-12-02',true)",[room,b]);
 await db.exec('reset role');const token='a'.repeat(64);await db.query("update pilot_display_devices set token_hash=encode(sha256(convert_to($1,'UTF8')),'hex'),paired_at=now(),expires_at=now()+interval '1 day' where id=$2",[token,device]);await db.exec('set role anon');
 const snapshot=(await db.query<{v:any}>('select get_pilot_display_substitutes($1) v',[token])).rows[0].v;assert.equal(snapshot.automatic,true);assert.equal(snapshot.opportunities.find((o:any)=>o.student_id===b&&!o.cover_id).coins,3);
 const request=randomUUID();const claim=()=>db.query('select claim_pilot_display_duty($1,$2,$3,$4,1)',[token,b,a,request]);await claim();await claim();
 await login(owner);assert.equal((await db.query<{n:number}>('select coin_net::int n from pilot_reward_balances where student_id=$1',[a])).rows[0].n,3);
 await db.query("select set_pilot_routine_check($1,$2,$3,'2026-12-02','lunch_brushing',true)",[room,term,a]);assert.equal((await db.query<{n:number}>('select coin_net::int n from pilot_reward_balances where student_id=$1',[a])).rows[0].n,3);
 if(revision==='0086'){await db.exec('reset role;set role anon');const cancel=randomUUID();for(let i=0;i<2;i++)await db.query("select set_pilot_display_lunch_task($1,$2,'noon_cleaning',false,true,$3)",[token,a,cancel]);await assert.rejects(db.query("select set_pilot_display_lunch_task($1,$2,'noon_cleaning',true,false,$3)",[token,b,randomUUID()]),/absent/);await login(owner);}else await db.query("select set_pilot_routine_check($1,$2,$3,'2026-12-02','noon_cleaning',false)",[room,term,a]);assert.equal((await db.query<{n:number}>('select coin_net::int n from pilot_reward_balances where student_id=$1',[a])).rows[0].n,0);
 assert.equal((await db.query<{status:string}>('select status from pilot_duty_makeups where id=$1',[auto.repayment_makeup_id])).rows[0].status,'pending');
 if(revision!=='0056'){
  assert.equal((await db.query<{status:string}>('select status from pilot_duty_covers where id=$1',[auto.id])).rows[0].status,'claimed','undo retains helper');
  if(revision==='0086'){await db.exec('reset role;set role anon');const complete=randomUUID();for(let i=0;i<2;i++)await db.query("select set_pilot_display_lunch_task($1,$2,'noon_cleaning',true,false,$3)",[token,a,complete]);await login(owner);}else await db.query("select set_pilot_routine_check($1,$2,$3,'2026-12-02','noon_cleaning',true)",[room,term,a]);
  assert.equal((await db.query<{status:string}>('select status from pilot_duty_makeups where id=$1',[auto.repayment_makeup_id])).rows[0].status,'completed','recheck settles same debt');
  assert.equal((await db.query<{n:number}>('select coin_net::int n from pilot_reward_balances where student_id=$1',[a])).rows[0].n,3,'recheck restores volunteer award once');
 }
 const exported=(await db.query<{v:any}>('select export_pilot_class($1) v',[room])).rows[0].v;assert.equal(JSON.parse(exported.payload).schema_revision,revision==='0086'?86:revision==='0063'?59:56);assert.equal((await verifyIsolatedExport(exported,room)).businessDataMatches,true);
 await db.exec('reset role');await db.query("update pilot_classes set deleted_at=now() where id=$1",[room]);
 assert.equal((await db.query<{enabled:boolean}>('select enabled from pilot_duty_automation where class_id=$1',[room])).rows[0].enabled,false,'pause disables automation');
 await db.exec('reset role');await db.query('update pilot_classes set deleted_at=null where id=$1',[room]);await login(owner);
 assert.equal((await db.query<{enabled:boolean}>('select enabled from pilot_duty_automation where class_id=$1',[room])).rows[0].enabled,false,'restore never silently enables');
 await db.exec('reset role');await db.query("update pilot_display_devices set revoked_at=now() where id=$1",[device]);await db.exec('set role anon');
 await assert.rejects(db.query('select get_pilot_display_lunch($1)',[token]),/denied|revoked|expired|invalid/i);await login(owner);
 await teacher(other);await assert.rejects(db.query('select configure_pilot_duty_automation($1,true)',[room]),/access denied/);await db.exec('reset role;set role anon');await assert.rejects(db.query('select run_pilot_duty_automation($1)',[room]),/permission denied/);
 }finally{await db.close();}
});
