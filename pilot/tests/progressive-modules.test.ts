import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {testDatabase} from './helpers/database';
import {featureDependencies,changeFeature,featureState,type SetupFacts} from '../lib/module-catalog';
import {verifyIsolatedExport} from '../scripts/isolated-export-verifier';
import type {ClassExport} from '../lib/class-export';
test('only strong dependencies join automatically; removing an account removes shop and levels but not backpack',()=>{
 assert.deepEqual(featureDependencies('homework'),[]);assert.deepEqual(featureDependencies('shop'),['rewards','backpack']);
 assert.deepEqual(changeFeature(['contact'],'shop',true),['base','contact','rewards','backpack','shop']);
 assert.deepEqual(changeFeature(['contact','rewards','levels','backpack','shop'],'rewards',false),['base','contact','backpack']);
 const facts:SetupFacts={roster:false,term:false,workbook:false,passport:false,duty:false,rules:false};assert.equal(featureState('contact',['contact'],facts),'ready');assert.equal(featureState('homework',['contact'],facts),'not_added');assert.equal(featureState('homework',['contact','homework'],facts),'setting_up');
});
test('contact works without a roster or term, versions and ownership are enforced, and export restores the new table',async()=>{
 const {db,teacher,login}=await testDatabase('0059');const owner=randomUUID(),other=randomUUID();try{
 await teacher(owner);const room=(await db.query<{id:string}>("select create_pilot_class_with_modules('基本班',array['contact']) id")).rows[0].id;
 await db.query("select save_pilot_contact_entry($1,'2026-12-06','明天帶水壺',0)",[room]);await assert.rejects(db.query("select save_pilot_contact_entry($1,'2026-12-06','覆蓋',0)",[room]),/changed/);
 await assert.rejects(db.query("select configure_pilot_features($1,array['shop'],array['homework'])",[room]),/changed/);
 await db.query("select configure_pilot_features($1,array['contact','shop'],array['base','contact'])",[room]);assert.deepEqual((await db.query<{enabled_modules:string[]}>('select enabled_modules from pilot_classes where id=$1',[room])).rows[0].enabled_modules,['backpack','base','contact','rewards','shop']);
 const snapshot=(await db.query<{v:ClassExport}>('select export_pilot_class($1) v',[room])).rows[0].v;assert.equal((await verifyIsolatedExport(snapshot,room)).businessDataMatches,true);
 await teacher(other);assert.equal((await db.query('select * from pilot_contact_entries')).rows.length,0);await assert.rejects(db.query("select save_pilot_contact_entry($1,'2026-12-06','他班',1)",[room]),/denied/);
 await login(owner);await db.exec('reset role;set role anon');await assert.rejects(db.query("select save_pilot_contact_entry($1,'2026-12-06','匿名',1)",[room]),/permission denied/);
 }finally{await db.close();}
});

test('backpack gifts work without coins; shop requires selected dependencies; disabling stops a live shop and never reopens it',async()=>{
 const {db,teacher}=await testDatabase('0059');try{await teacher(randomUUID());const room=(await db.query<{id:string}>("select create_pilot_class_with_modules('背包班',array['backpack']) id")).rows[0].id;
 const student=(await db.query<{id:string}>("select add_pilot_student($1,1,'學生') id",[room])).rows[0].id;
 const item=(await db.query<{id:string}>("select save_pilot_shop_item($1,null,$2,0,'點歌','🎤','privilege','一次',3,1,-1) id",[room,randomUUID()])).rows[0].id;
 await db.query("select gift_pilot_reward($1,$2,$3,$4,'老師贈送')",[room,student,item,randomUUID()]);assert.equal((await db.query('select * from pilot_student_rewards')).rows.length,1);
 await assert.rejects(db.query('select get_pilot_shop_eligibility($1,$2)',[room,student]),/denied/);
 await db.query("select configure_pilot_modules($1,array['shop'])",[room]);
 const {defaultRewardRules}=await import('../lib/reward-rules');await db.query('select save_pilot_reward_rules($1,$2::jsonb,0)',[room,JSON.stringify(defaultRewardRules)]);
 await db.query('select configure_pilot_shop($1,true,0)',[room]);
 await assert.rejects(db.query("select adjust_pilot_rewards($1,$2,$3,0,2,'XP未加入')",[room,student,randomUUID()]),/XP module/);
 await db.query("select configure_pilot_modules($1,array['backpack'])",[room]);
 // Verify via owner-independent inspection because coin-only tables are hidden after disabling rewards.
 await db.exec('reset role');assert.equal((await db.query<{is_open:boolean}>('select is_open from pilot_shop_settings where class_id=$1',[room])).rows[0].is_open,false);
 }finally{await db.close();}
});

test('migration preserves legacy module capabilities and business rows, bulk names are atomic, and basic contact reaches paired display',async()=>{
 const {db,teacher,login}=await testDatabase('0058'),owner=randomUUID();try{await teacher(owner);const room=(await db.query<{id:string}>("select create_pilot_class_with_modules('既有班',array['homework','rewards']) id")).rows[0].id;
 const {readFile}=await import('node:fs/promises');await db.exec('reset role');await db.exec(await readFile(new URL('../supabase/migrations/0059_progressive_modules.sql',import.meta.url),'utf8'));await login(owner);
 const selected=(await db.query<{enabled_modules:string[]}>('select enabled_modules from pilot_classes where id=$1',[room])).rows[0].enabled_modules;for(const key of ['homework','contact','rewards','shop','backpack','levels'])assert.ok(selected.includes(key));
 await assert.rejects(db.query('select add_pilot_students_batch($1,$2)',[room,['正常','']]),/Name required/);assert.equal((await db.query('select * from pilot_students')).rows.length,0);
 await db.query('select add_pilot_students_batch($1,$2)',[room,['甲','乙']]);assert.deepEqual((await db.query<{seat:number;name:string}>('select seat,name from pilot_students order by seat')).rows,[{seat:1,name:'甲'},{seat:2,name:'乙'}]);
 await db.query("select save_pilot_contact_entry($1,timezone('Asia/Taipei',now())::date,'今天帶水壺',0)",[room]);
 const pairing=(await db.query<{p:{code:string}}>("select create_pilot_display_pairing($1,'測試白板') p",[room])).rows[0].p;await db.exec('reset role;set role anon');const token=(await db.query<{p:{token:string}}>('select pair_pilot_display($1) p',[pairing.code])).rows[0].p.token;
 const snapshot=(await db.query<{v:{notes:string;contact_enabled:boolean;contact_exists:boolean}}>('select get_pilot_display_contact($1) v',[token])).rows[0].v;assert.equal(snapshot.contact_enabled,true);assert.equal(snapshot.contact_exists,true);assert.match(snapshot.notes,/今天帶水壺/);
 }finally{await db.close();}
});

test('routine coins do not require XP or homework, basic contact enables copying, and existing XP rewards can still reverse after removal',async()=>{
 const {db,teacher,login}=await testDatabase('0059'),owner=randomUUID();try{await teacher(owner);const room=(await db.query<{id:string}>("select create_pilot_class_with_modules('生活班',array['contact','routines','rewards']) id")).rows[0].id;const student=(await db.query<{id:string}>("select add_pilot_student($1,1,'學生') id",[room])).rows[0].id;const term=(await db.query<{id:string}>("select create_pilot_term($1,'學期','2026-09-01','2027-01-20') id",[room])).rows[0].id;
 const {defaultRewardRules}=await import('../lib/reward-rules');await db.query('select save_pilot_reward_rules($1,$2::jsonb,0)',[room,JSON.stringify(defaultRewardRules)]);await db.query('select configure_pilot_routine_rewards($1,true)',[room]);await db.exec('reset role');await db.exec("create or replace function pilot_private.reward_today() returns date language sql stable as $$select date '2026-12-07'$$");await login(owner);
 await db.query("select set_pilot_routine_check($1,$2,$3,'2026-12-07','morning_cleaning',true)",[room,term,student]);assert.equal((await db.query<{xp_total:number}>('select xp_total from pilot_reward_balances where class_id=$1',[room])).rows[0].xp_total,0);
 await db.query("select save_pilot_contact_entry($1,'2026-12-07','帶水壺',0)",[room]);await db.query("select set_pilot_routine_check($1,$2,$3,'2026-12-07','contact_book_copied',true)",[room,term,student]);
 await db.query("select configure_pilot_modules($1,array['contact','routines','rewards','levels'])",[room]);await db.query("select set_pilot_routine_check($1,$2,$3,'2026-12-07','lunch_brushing',true)",[room,term,student]);assert.equal((await db.query<{xp_total:number}>('select xp_total from pilot_reward_balances where class_id=$1',[room])).rows[0].xp_total,2);
 await db.query("select configure_pilot_modules($1,array['contact','routines','rewards'])",[room]);await db.query("select set_pilot_routine_check($1,$2,$3,'2026-12-07','lunch_brushing',false)",[room,term,student]);assert.equal((await db.query<{xp_total:number}>('select xp_total from pilot_reward_balances where class_id=$1',[room])).rows[0].xp_total,0);
 }finally{await db.close();}
});
test('initial setup creates class and roster atomically with basic contact ready and other features off',async()=>{
 const {db,teacher}=await testDatabase('0059');try{await teacher(randomUUID());await assert.rejects(db.query("select create_pilot_class_with_roster('班級',$1)",[['正常','']]),/Name required/);assert.equal((await db.query('select * from pilot_classes')).rows.length,0);
 const room=(await db.query<{id:string}>("select create_pilot_class_with_roster('四年甲班',$1) id",[['甲','乙']])).rows[0].id;
 assert.deepEqual((await db.query<{enabled_modules:string[]}>('select enabled_modules from pilot_classes where id=$1',[room])).rows[0].enabled_modules,['base','contact']);assert.equal((await db.query('select * from pilot_students')).rows.length,2);
 }finally{await db.close();}
});

test('contact-only teachers can author assignments without enabling homework checking',async()=>{
 const {db,teacher,login}=await testDatabase('0059');const owner=randomUUID(),other=randomUUID();try{
 await teacher(owner);const room=(await db.query<{id:string}>("select create_pilot_class_with_roster('聯絡簿班',array['甲']) id")).rows[0].id;
 const student=(await db.query<{id:string}>('select id from pilot_students where class_id=$1',[room])).rows[0].id;
 const term=(await db.query<{id:string}>("select create_pilot_term($1,'上學期','2026-08-31','2027-01-20') id",[room])).rows[0].id;
 const book=(await db.query<{id:string}>("select save_pilot_workbook($1,null,'國語','國習') id",[room])).rows[0].id;
 const assignment=(await db.query<{id:string}>("select save_pilot_assignment($1,$2,'2026-12-04',null,$3,'12-15',true,true) id",[room,term,book])).rows[0].id;
 assert.equal((await db.query<{due_day:string}>('select due_day::text from pilot_assignments where id=$1',[assignment])).rows[0].due_day,'2026-12-07');
 assert.deepEqual((await db.query<{enabled_modules:string[]}>('select enabled_modules from pilot_classes where id=$1',[room])).rows[0].enabled_modules,['base','contact']);
 await assert.rejects(db.query("select set_pilot_homework_check($1,$2,$3,'completed')",[room,assignment,student]),/denied/);
 await db.query('select archive_pilot_assignment($1,$2,true)',[room,assignment]);await db.query('select archive_pilot_assignment($1,$2,false)',[room,assignment]);
 await db.query("select save_pilot_contact_notes($1,$2,'2026-12-04','帶水壺')",[room,term]);
 await db.exec('reset role');await db.exec("create or replace function pilot_private.display_today() returns date language sql stable as $$select date '2026-12-04'$$");await login(owner);
 const pair=(await db.query<{p:{code:string}}>("select create_pilot_display_pairing($1,'測試白板') p",[room])).rows[0].p;await db.exec('reset role;set role anon');const token=(await db.query<{p:{token:string}}>('select pair_pilot_display($1) p',[pair.code])).rows[0].p.token;
 const display=(await db.query<{v:{homework_enabled:boolean;assigned:unknown[];due:unknown[];notes:string;contact_exists:boolean}}>('select get_pilot_display_contact($1) v',[token])).rows[0].v;assert.equal(display.homework_enabled,false);assert.equal(display.assigned.length,1);assert.equal(display.due.length,0);assert.equal(display.contact_exists,true);assert.match(display.notes,/帶水壺/);
 await teacher(other);assert.equal((await db.query('select * from pilot_assignments')).rows.length,0);await assert.rejects(db.query("select save_pilot_workbook($1,null,'數學','數習')",[room]),/denied/);
 await db.exec('reset role;set role anon');await assert.rejects(db.query("select save_pilot_workbook($1,null,'數學','數習')",[room]),/permission denied/);
 }finally{await db.close();}
});
