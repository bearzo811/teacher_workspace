import test from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {testDatabase} from './helpers/database';import {defaultRewardRules} from '../lib/reward-rules';
for(const source of ['passport','homework'] as const)test(`current ${source} penalties skip absence/holidays, replay safely and floor coins at zero`,async()=>{
 const {db,teacher,login}=await testDatabase('0088'),owner=randomUUID();
 try{
 await db.exec(`create or replace function pilot_private.overdue_now() returns timestamptz language sql stable as $$select current_setting('test.penalty_now')::timestamptz$$;
 create or replace function pilot_private.homework_overdue_now() returns timestamptz language sql stable as $$select current_setting('test.penalty_now')::timestamptz$$;`);
 const clock=async(stamp:string)=>{await db.exec('reset role');await db.query("select set_config('test.penalty_now',$1,false)",[stamp]);};
 await clock('2026-12-14 09:00:00+08');await teacher(owner);
 const room=(await db.query<{id:string}>("select create_pilot_class_with_roster('扣點隔離驗收',array['正常','請假','僅一幣','零幣','已交完成']) id")).rows[0].id;
 await db.query("select configure_pilot_modules($1,array['base','homework','periodic_checks','passport','rewards'])",[room]);
 const ids=(await db.query<{id:string}>('select id from pilot_students where class_id=$1 order by seat',[room])).rows.map(r=>r.id);
 const term=(await db.query<{id:string}>("select create_pilot_term($1,'學期','2026-11-30','2027-01-31') id",[room])).rows[0].id;
 await db.query('select save_pilot_reward_rules($1,$2,0)',[room,JSON.stringify({...defaultRewardRules,passport_overdue_daily_coins:-5,homework_missed_coins:-1})]);
 await db.query(`select configure_pilot_${source}_overdue($1,true)`,[room]);
 for(const [i,coins]of [10,10,1,0,10].entries())if(coins)await db.query("select adjust_pilot_rewards($1,$2,$3,$4,0,'虛構餘額')",[room,ids[i],randomUUID(),coins]);
 await db.query("select set_pilot_attendance($1,$2,'2026-12-14',true)",[room,ids[1]]);
 const plan=(await db.query<{id:string}>("select create_pilot_passport($1,$2,'W1護照',1,1) id",[room,term])).rows[0].id;
 const book=(await db.query<{id:string}>("select save_pilot_workbook($1,null,'國語','習作') id",[room])).rows[0].id;
 const assignment=(await db.query<{id:string}>("select save_pilot_assignment($1,$2,'2026-12-11',null,$3,'今日應繳',true,true) id",[room,term,book])).rows[0].id;
 const holidayWork=(await db.query<{id:string}>("select save_pilot_assignment($1,$2,'2026-12-14',null,$3,'假日候選',true,true) id",[room,term,book])).rows[0].id;
 await db.query('select set_pilot_passport_check($1,$2,$3,1,true)',[room,plan,ids[4]]);
 await db.query("select set_pilot_homework_check($1,$2,$3,'pending')",[room,assignment,ids[4]]);
 await db.query("select set_pilot_day($1,'2026-12-15',false,'虛構放假')",[term]);
 await db.exec('reset role');
 // Keep fixture creation/eligibility before cutoff regardless of the host clock.
 await db.query("update pilot_students set created_at='2026-12-01',homework_eligible_since='2026-12-01' where class_id=$1",[room]);
 await db.query("update pilot_workbooks set homework_eligible_since='2026-12-01' where class_id=$1",[room]);
 await db.query("update pilot_assignments set created_at='2026-12-01',homework_eligible_since='2026-12-01' where class_id=$1",[room]);
 await db.query("update pilot_assignments set due_day='2026-12-15' where id=$1",[holidayWork]);
 const settle=async()=>{await db.exec('reset role');return (await db.query<{n:number}>(`select pilot_private.settle_${source}_overdue_class($1) n`,[room])).rows[0].n;};
 const balances=async()=>{await db.exec('reset role');return (await db.query<{coin_net:number}>('select coalesce(b.coin_net,0) coin_net from pilot_students s left join pilot_reward_balances b on b.class_id=s.class_id and b.student_id=s.id where s.class_id=$1 order by s.seat',[room])).rows.map(r=>Number(r.coin_net));};
 await clock('2026-12-14 00:10:00+08');assert.equal(await settle(),0,'never backfill activation-before days');assert.deepEqual(await balances(),[10,10,1,0,10]);
 await clock('2026-12-15 00:10:00+08');assert.equal(await settle(),3,'normal, low and zero receipts; absent and completed/handed in excluded');
 assert.deepEqual(await balances(),[source==='passport'?5:9,10,0,0,10]);
 const count=async()=>Number((await db.query<{n:number}>(`select count(*)::integer n from pilot_${source}_overdue_entries where class_id=$1`,[room])).rows[0].n);
 const firstCount=await count();assert.equal(await settle(),0);assert.equal(await count(),firstCount);
 await login(owner);await db.query("select adjust_pilot_rewards($1,$2,$3,3,0,'虛構新獎勵')",[room,ids[3],randomUUID()]);await db.exec('reset role');assert.equal(await settle(),0);assert.equal((await balances())[3],3,'zero-floor receipt never becomes a collectible debt on replay');
 const after=await balances();await clock('2026-12-16 00:10:00+08');assert.equal(await settle(),0,'holiday skips even a due assignment or missing prior passport');assert.deepEqual(await balances(),after);
 await clock('2026-12-20 00:10:00+08');assert.equal(await settle(),0,'weekend is not a school day');assert.deepEqual(await balances(),after);
 assert.equal((await db.query<{n:number}>('select count(*)::integer n from pilot_reward_balances where class_id=$1 and (coin_net<0 or xp_total<>0)',[room])).rows[0].n,0);
 }finally{await db.close();}
});
