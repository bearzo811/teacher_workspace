import test from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {readFile} from 'node:fs/promises';import {testDatabase} from './helpers/database';import {defaultRewardRules} from '../lib/reward-rules';
for(const skip of [[],['0059']])test(`extended homework can be withdrawn on personal due day without changing teacher protection (${skip.length?'cloud':'progressive'})`,async()=>{
 const {db,teacher,login}=await testDatabase('0087',skip),owner=randomUUID(),token='f'.repeat(64);
 try{
 await db.exec("create or replace function pilot_private.display_today() returns date language sql stable as $$select date '2026-12-14'$$;create or replace function pilot_private.reward_today() returns date language sql stable as $$select date '2026-12-14'$$;");await teacher(owner);
 const room=(await db.query<{id:string}>("select create_pilot_class_with_roster('延期驗收',array['虛構學生']) id")).rows[0].id;
 await db.query("select configure_pilot_modules($1,array['base','contact','homework','rewards'])",[room]);
 const student=(await db.query<{id:string}>('select id from pilot_students where class_id=$1',[room])).rows[0].id;
 const term=(await db.query<{id:string}>("select create_pilot_term($1,'學期','2026-12-01','2027-01-31') id",[room])).rows[0].id;
 const book=(await db.query<{id:string}>("select save_pilot_workbook($1,null,'數學','習作') id",[room])).rows[0].id;
 const work=(await db.query<{id:string}>("select save_pilot_assignment($1,$2,'2026-12-09',null,$3,'驗收',true,true) id",[room,term,book])).rows[0].id;
 await db.query("select set_pilot_homework_exception($1,$2,$3,'extended','2026-12-14','測試',0)",[room,work,student]);
 await db.query('select save_pilot_reward_rules($1,$2,0)',[room,JSON.stringify(defaultRewardRules)]);await db.query('select configure_pilot_homework_rewards($1,true)',[room]);
 await db.exec('reset role');await db.query("insert into pilot_display_devices(class_id,name,code_expires_at,created_by,token_hash,paired_at,expires_at) values($1,'白板',now(),$2,encode(sha256(convert_to($3,'UTF8')),'hex'),now(),now()+interval '1 day')",[room,owner,token]);
 const board=()=>db.exec('reset role;set role anon');
 const submit=async()=>{const key=randomUUID();await board();await db.query('select submit_pilot_display_homework($1,$2,$3,$4)',[token,student,work,key]);await db.exec('reset role');await db.query("update pilot_display_submissions set created_at='2026-12-14 04:00:00Z' where request_id=$1",[key]);await board();return key;};
 const undo=async(key:string)=>(await db.query<{v:string}>('select undo_pilot_display_homework($1,$2,$3) v',[token,student,key])).rows[0].v;
 const first=await submit();await assert.rejects(undo(first),/Today submission required/,'reproduces deployed defect before forward migration');
 await db.exec('reset role');await db.exec(await readFile(new URL('../supabase/migrations/0088_extended_homework_undo.sql',import.meta.url),'utf8'));await board();
 assert.equal(await undo(first),'missing','existing valid receipt works after migration');assert.equal(await undo(first),'missing','repeated withdrawal is idempotent');
 const second=await submit();await login(owner);await db.query("select set_pilot_homework_check($1,$2,$3,'completed')",[room,work,student]);
 const balance=async()=>{await login(owner);return Number((await db.query<{v:number}>('select coin_net v from pilot_reward_balances where student_id=$1',[student])).rows[0].v);};
 assert.equal(await balance(),2,'extended deadline gets on-time reward');await board();assert.equal(await undo(second),'protected');assert.equal(await balance(),2);
 await db.query("select set_pilot_homework_check($1,$2,$3,'missing')",[room,work,student]);assert.equal(await balance(),0);
 const third=await submit();await login(owner);await db.query("select set_pilot_homework_exception($1,$2,$3,'extended','2026-12-15','再延期',1)",[room,work,student]);await board();await assert.rejects(undo(third),/Today submission required/,'future personal due date is not an undo bypass');
 }finally{await db.close();}
});
