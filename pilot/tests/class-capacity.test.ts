import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {testDatabase} from './helpers/database';
import {planDuty} from '../lib/duty';
import {verifyIsolatedExport} from '../scripts/isolated-export-verifier';
import type {ClassExport} from '../lib/class-export';
test('35-student capacity preserves owner boundaries, restoration cap, duty publication and export restore',async()=>{
 const {db,teacher,login}=await testDatabase('0057'),owner=randomUUID(),other=randomUUID();
 try{
 await teacher(owner);
 const room=(await db.query<{id:string}>("select create_pilot_class_with_modules('35人測試',array['duty']) id")).rows[0].id;
 const roster:{id:string;seat:number;name:string}[]=[];
 for(let seat=1;seat<=35;seat++)roster.push({id:(await db.query<{id:string}>('select add_pilot_student($1,$2,$3) id',[room,seat,`學生${seat}`])).rows[0].id,seat,name:`學生${seat}`});
 await assert.rejects(db.query("select add_pilot_student($1,36,'超額')",[room]),/limit/);
 await db.query('select archive_pilot_student($1)',[roster[0].id]);
 const extra=(await db.query<{id:string}>("select add_pilot_student($1,36,'替補') id",[room])).rows[0].id;
 await assert.rejects(db.query('select restore_pilot_student($1)',[roster[0].id]),/limit/);
 await db.query('select archive_pilot_student($1)',[extra]);await db.query('select restore_pilot_student($1)',[roster[0].id]);
 const term=(await db.query<{id:string}>("select create_pilot_term($1,'學期','2026-12-01','2026-12-04') id",[room])).rows[0].id;
 const jobs=[{id:'clean',name:'打掃',group:'值日',slots:35,weight:1,exclusive:false}];
 const schedule=['01','02','03','04'].flatMap(day=>roster.map((s,i)=>({day:`2026-12-${day}`,job_id:'clean',slot:i+1,student_id:s.id})));
 await db.query('select publish_pilot_duty_plan($1,$2,$3,$4,$5,$6,0,$7)',[room,term,'2026-12-01',JSON.stringify(jobs),JSON.stringify(schedule),JSON.stringify(roster),randomUUID()]);
 const exported=(await db.query<{v:ClassExport}>('select export_pilot_class($1) v',[room])).rows[0].v;assert.equal(JSON.parse(exported.payload).schema_revision,57);assert.equal((await verifyIsolatedExport(exported,room)).businessDataMatches,true);
 await teacher(other);await assert.rejects(db.query("select add_pilot_student($1,37,'別班')",[room]),/denied/);await login(owner);
 }finally{await db.close();}
});
test('duty allocation accepts 9, 20 and 35 students without losing any daily slot',()=>{
 for(const count of [9,20,35]){
 const roster=Array.from({length:count},(_,i)=>({id:`s${i}`,seat:i+1,name:`學生${i}`}));
 const result=planDuty({id:'t',name:'學期',active:true,start_date:'2026-12-01',end_date:'2026-12-04'},[],roster,[{id:'clean',name:'打掃',group:'值日',slots:count,weight:1,exclusive:false}]);
 assert.equal(result.assignments.length,count*4);
 }
});
