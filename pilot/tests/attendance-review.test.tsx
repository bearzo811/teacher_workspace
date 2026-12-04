import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
import {attendanceSummary,validAttendanceDay,adjacentAttendanceDay} from '../lib/attendance';
import {testDatabase} from './helpers/database';
const require=createRequire(import.meta.url);
require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};};
const {AttendanceReview}=require('../app/workspace/attendance/review');
const students=[{id:'a',seat:1,name:'<學生甲>'},{id:'b',seat:2,name:'乙'},{id:'c',seat:3,name:'丙'}];
test('attendance defaults missing records to present, excludes removed students and keeps the named absence list',()=>{
 const records=[{student_id:'a',absent:false},{student_id:'b',absent:true},{student_id:'gone',absent:true}];
 const summary=attendanceSummary(students,records);assert.equal(summary.present,2);assert.equal(summary.absent,1);assert.deepEqual(summary.absentStudents,[students[1]]);
 const html=renderToStaticMarkup(<AttendanceReview classId="c" day="2026-12-03" students={students} records={records} preview/>);
 assert.match(html,/&lt;學生甲&gt;/);assert.match(html,/請假：2 號 乙/);assert.doesNotMatch(html,/未確認|已確認/);assert.equal((html.match(/scope="row"/g)??[]).length,3);assert.equal((html.match(/aria-pressed="true"/g)??[]).length,3);assert.doesNotMatch(html,/<select|<form/);
});
test('attendance has explicit empty state and does not crop a larger roster',()=>{
 assert.match(renderToStaticMarkup(<AttendanceReview classId="c" day="2026-12-03" students={[]} records={[]} preview/>),/尚無使用中學生/);
 const html=renderToStaticMarkup(<AttendanceReview classId="c" day="2026-12-03" students={Array.from({length:30},(_,i)=>({id:String(i),seat:i+1,name:`學生${i+1}`}))} records={[]} preview/>);assert.equal((html.match(/scope="row"/g)??[]).length,30);assert.equal((html.match(/aria-pressed="true"/g)??[]).length,30);
});
test('attendance dates include return days, out-of-term and future dates while navigation respects calendar boundaries',()=>{
 assert.equal(validAttendanceDay('2026-08-28'),true);assert.equal(validAttendanceDay('2027-07-01'),true);assert.equal(validAttendanceDay('2026-02-30'),false);assert.equal(validAttendanceDay('1999-12-31'),false);assert.equal(adjacentAttendanceDay('2026-12-31',1),'2027-01-01');assert.equal(adjacentAttendanceDay('2028-03-01',-1),'2028-02-29');assert.equal(adjacentAttendanceDay('2000-01-01',-1),null);assert.equal(adjacentAttendanceDay('2100-12-31',1),null);
});
test('attendance writes remain independent of optional modules and terms and deny other teachers or anonymous writers',async()=>{
 const {db,teacher,login}=await testDatabase('0055'),owner=randomUUID(),other=randomUUID();
 try{await teacher(owner);const room=(await db.query<{id:string}>("select create_pilot_class_with_modules('獨立點名測試',array[]::text[]) id")).rows[0].id;const student=(await db.query<{id:string}>("select add_pilot_student($1,1,'虛構學生') id",[room])).rows[0].id;
 await db.query("select set_pilot_attendance($1,$2,'2026-08-28',true)",[room,student]);await db.query("select set_pilot_attendance($1,$2,'2026-08-28',true)",[room,student]);assert.equal((await db.query<{n:number}>('select count(*)::int n from pilot_attendance where class_id=$1',[room])).rows[0].n,1);
 await db.query("select set_pilot_attendance($1,$2,'2026-08-28',false)",[room,student]);assert.equal((await db.query<{absent:boolean}>('select absent from pilot_attendance where class_id=$1',[room])).rows[0].absent,false);
 await db.exec('reset role');assert.equal((await db.query<{n:number}>('select count(*)::int n from pilot_routine_checks where class_id=$1',[room])).rows[0].n,0);assert.equal((await db.query<{n:number}>('select count(*)::int n from pilot_reward_ledger where class_id=$1',[room])).rows[0].n,0);
 await teacher(other);await assert.rejects(db.query("select set_pilot_attendance($1,$2,'2026-08-28',true)",[room,student]),/denied/);await db.exec('reset role;set role anon');await assert.rejects(db.query("select set_pilot_attendance($1,$2,'2026-08-28',true)",[room,student]),/permission denied/);await login(owner);
 }finally{await db.close();}
});
