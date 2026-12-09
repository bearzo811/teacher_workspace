import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {testDatabase} from './helpers/database';
for(const skip of [[],['0059']])test(`assignment-only contact book supports copy checks (${skip.length?'cloud':'progressive'})`,async()=>{
 const {db,teacher,login}=await testDatabase('0065',skip),owner=randomUUID(),token='e'.repeat(64);
 try{
 await teacher(owner);const room=(await db.query<{id:string}>("select create_pilot_class_with_modules('測試',array['homework','routines']) id")).rows[0].id;
 const student=(await db.query<{id:string}>("select add_pilot_student($1,1,'甲') id",[room])).rows[0].id;
 const term=(await db.query<{id:string}>("select create_pilot_term($1,'學期','2026-12-07','2026-12-09') id",[room])).rows[0].id;
 await db.exec('reset role');await db.exec("create or replace function pilot_private.display_today() returns date language sql stable as $$select date '2026-12-07'$$;");
 const book=randomUUID(),assignment=randomUUID();await db.query("insert into pilot_workbooks(id,class_id,subject,name) values($1,$2,'國語','國習')",[book,room]);
 await db.query("insert into pilot_assignments(id,class_id,term_id,contact_day,due_day,workbook_id,content) values($1,$2,$3,'2026-12-07','2026-12-08',$4,'999')",[assignment,room,term,book]);
 await db.query("insert into pilot_display_devices(class_id,name,code_expires_at,created_by,token_hash,paired_at,expires_at) values($1,'白板',now(),$2,encode(sha256(convert_to($3,'UTF8')),'hex'),now(),now()+interval '1 day')",[room,owner,token]);
 await db.exec('set role anon');const snapshot=async()=>(await db.query<{v:any}>('select get_pilot_display_contact($1,$2) v',[token,student])).rows[0].v;
 const before=await snapshot();assert.equal(before.contact_exists,true);assert.equal(before.assigned.length,1);assert.equal(before.due.length,0,'today written homework stays due tomorrow');
 await db.query("select complete_pilot_display_routine($1,$2,'contact_book_copied',$3)",[token,student,randomUUID()]);
 const copied=(await snapshot()).routine_checks.find((r:{task_key:string})=>r.task_key==='contact_book_copied');
 await db.query("select set_pilot_display_contact_task($1,$2,'contact_book_copied',false,true,$3,$4)",[token,student,copied.updated_at,randomUUID()]);
 await login(owner);await db.query("select set_pilot_routine_check($1,$2,$3,'2026-12-07','contact_book_copied',true)",[room,term,student]);await db.query("select set_pilot_routine_check($1,$2,$3,'2026-12-07','contact_book_copied',false)",[room,term,student]);
 await db.exec('reset role');await db.query('update pilot_assignments set archived=true where id=$1',[assignment]);await db.exec('set role anon');
 const after=await snapshot();assert.equal(after.contact_exists,false);const current=after.routine_checks.find((r:{task_key:string})=>r.task_key==='contact_book_copied');
 await assert.rejects(db.query("select set_pilot_display_contact_task($1,$2,'contact_book_copied',true,false,$3,$4)",[token,student,current.updated_at,randomUUID()]),/Contact book required/i);
 }finally{await db.close();}
});
