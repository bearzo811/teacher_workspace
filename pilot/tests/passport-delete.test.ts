import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {testDatabase} from './helpers/database';
test('passport deletion only permits the owner to remove an unused plan, including archived plans',async()=>{
 const {db,teacher,login}=await testDatabase('0058'),owner=randomUUID(),other=randomUUID();
 try{
 await teacher(owner);
 const room=(await db.query<{id:string}>("select create_pilot_class_with_modules('測試',array['passport']) id")).rows[0].id;
 const term=(await db.query<{id:string}>("select create_pilot_term($1,'學期','2026-09-01','2027-01-20') id",[room])).rows[0].id;
 const student=(await db.query<{id:string}>("select add_pilot_student($1,1,'學生') id",[room])).rows[0].id;
 const plan=async(name:string)=>(await db.query<{id:string}>("select create_pilot_passport($1,$2,$3,1,3) id",[room,term,name])).rows[0].id;
 const empty=await plan('誤建'),used=await plan('有紀錄');
 await db.query('select set_pilot_passport_check($1,$2,$3,1,false)',[room,used,student]);
 await assert.rejects(db.query('select delete_empty_pilot_passport($1,$2)',[room,used]),/history/);
 await teacher(other);await assert.rejects(db.query('select delete_empty_pilot_passport($1,$2)',[room,empty]),/denied/);
 await login(owner);await db.query('select archive_pilot_passport($1,$2,true)',[room,empty]);await db.query('select delete_empty_pilot_passport($1,$2)',[room,empty]);
 assert.equal((await db.query('select id from pilot_passports where id=$1',[empty])).rows.length,0);
 assert.equal((await db.query('select id from pilot_passports where id=$1',[used])).rows.length,1);
 await db.exec('reset role;set role anon');await assert.rejects(db.query('select delete_empty_pilot_passport($1,$2)',[room,used]),/permission denied/);
 }finally{await db.close();}
});
