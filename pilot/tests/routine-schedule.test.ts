import test from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {testDatabase} from './helpers/database';import {taskDefinition,type CustomTask} from '../lib/custom-tasks';import {registeredOptions} from '../lib/registered-tasks';import {dailyLifeTasks} from '../lib/life-task-overview';

test('registered daily work supports selected weekdays across teacher, device and export, preserving historical awards',async()=>{
 const {db,teacher,login}=await testDatabase('0084'),who=randomUUID(),token='f'.repeat(64);
 try{
 await db.exec("create or replace function pilot_private.reward_today() returns date language sql stable as $$select date '2026-12-11'$$;create or replace function pilot_private.display_today() returns date language sql stable as $$select date '2026-12-11'$$");
 await teacher(who);const room=(await db.query<any>("select create_pilot_class_with_modules('虛構班',array['base','life_tasks','rewards']) id")).rows[0].id;
 const a=(await db.query<any>("select add_pilot_student($1,1,'甲') id",[room])).rows[0].id,b=(await db.query<any>("select add_pilot_student($1,2,'乙') id",[room])).rows[0].id;
 const term=(await db.query<any>("select create_pilot_term($1,'學期','2026-12-01','2027-01-31') id",[room])).rows[0].id;
 const {defaultRewardRules}=await import('../lib/reward-rules');await db.query('select save_pilot_reward_rules($1,$2,0)',[room,JSON.stringify(defaultRewardRules)]);await db.query('select configure_pilot_routine_rewards($1,true)',[room]);
 await db.query("select set_pilot_routine_check($1,$2,$3,'2026-12-11','morning_cleaning',true)",[room,term,a]);
 const ledger=(await db.query('select * from pilot_reward_ledger order by id')).rows,balances=(await db.query('select * from pilot_reward_balances order by student_id')).rows;
 let task=(await db.query<CustomTask>("select * from pilot_custom_tasks where class_id=$1 and source_key='morning_cleaning'",[room])).rows[0];
 const definition={...taskDefinition(task),weekdays:[2,4]};const version=(await db.query<any>('select save_pilot_registered_task($1,$2,$3,$4,false) v',[room,task.id,JSON.stringify(definition),task.version])).rows[0].v;
 assert.deepEqual((await db.query('select * from pilot_reward_ledger order by id')).rows,ledger);assert.deepEqual((await db.query('select * from pilot_reward_balances order by student_id')).rows,balances);
 assert.equal((await db.query<any>("select status from pilot_custom_checks where task_id=$1 and student_id=$2 and period='2026-12-11'",[task.id,a])).rows[0].status,'done');
 await assert.rejects(db.query('select save_pilot_registered_task($1,$2,$3,$4,false)',[room,task.id,JSON.stringify({...definition,weekdays:[3]}),task.version]),/changed/);
 await assert.rejects(db.query('select save_pilot_registered_task($1,$2,$3,$4,false)',[room,task.id,JSON.stringify({...definition,weekdays:[]}),version]),/Invalid/);
 task=(await db.query<CustomTask>('select * from pilot_custom_tasks where id=$1',[task.id])).rows[0];assert.equal(dailyLifeTasks([task],'2026-12-11',true,false).length,0);assert.equal(dailyLifeTasks([task],'2026-12-15',true,false).length,1);
 await assert.rejects(db.query("select set_pilot_custom_check($1,$2,$3,'2026-12-11','done',0)",[room,task.id,b]),/not scheduled/);
 await assert.rejects(db.query("select set_pilot_routine_check($1,$2,$3,'2026-12-11','morning_cleaning',true)",[room,term,b]),/not scheduled/);
 await db.query("select set_pilot_custom_check($1,$2,$3,'2026-12-15','done',0)",[room,task.id,b]);
 await db.exec('reset role');await db.query("insert into pilot_display_devices(class_id,name,code_expires_at,created_by,token_hash,paired_at,expires_at) values($1,'測試白板',now(),$2,encode(sha256(convert_to($3,'UTF8')),'hex'),now(),now()+interval '1 day')",[room,who,token]);await db.exec("select set_config('request.jwt.claims','{}',false);set role anon");
 const catalog=(await db.query<any>('select get_pilot_display_task_catalog($1) v',[token])).rows[0].v;const item=catalog.find((t:any)=>t.key==='morning_cleaning');assert.equal(item.scheduled,false);assert.deepEqual(registeredOptions([{id:item.key,name:item.name}],catalog,'routine'),[]);
 await assert.rejects(db.query('select complete_pilot_display_routine($1,$2,$3,$4)',[token,b,'morning_cleaning',randomUUID()]),/not scheduled/);
 await assert.rejects(db.query('select save_pilot_registered_task($1,$2,$3,$4,false)',[room,task.id,JSON.stringify(definition),version]),/permission/);
 await login(who);await db.query("select set_pilot_custom_check($1,$2,$3,'2026-12-11','missing',1)",[room,task.id,a]);assert.equal((await db.query<any>("select status from pilot_custom_checks where task_id=$1 and student_id=$2 and period='2026-12-11'",[task.id,a])).rows[0].status,'missing');
 const snapshot=(await db.query<any>('select export_pilot_class($1) v',[room])).rows[0].v;assert.equal(JSON.parse(snapshot.payload).schema_revision,84);const {verifyIsolatedExport}=await import('../scripts/isolated-export-verifier');assert.equal((await verifyIsolatedExport(snapshot,room)).businessDataMatches,true);
 await teacher(randomUUID());await assert.rejects(db.query('select save_pilot_registered_task($1,$2,$3,$4,false)',[room,task.id,JSON.stringify(definition),version]),/denied/);
 }finally{await db.close();}
});
