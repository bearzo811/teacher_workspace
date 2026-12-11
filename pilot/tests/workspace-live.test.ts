import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {testDatabase} from './helpers/database';
import {defaultRewardRules} from '../lib/reward-rules';
import {workspaceNavigation,activeWorkspaceNav} from '../lib/workspace-navigation';
import {queueHref,queuePage,normalizeQueue,type QueueRaw} from '../lib/workspace-queue';
import {homeworkProgress,dayProgress} from '../lib/workspace-summary';

test('workspace navigation respects class modules and service gates and highlights the most specific route',()=>{
 const flags={PILOT_HOMEWORK_CHECKS_ENABLED:'true',PILOT_CONTACT_BOOK_ENABLED:'true',PILOT_BACKPACK_ENABLED:'true',PILOT_ATTENDANCE_ENABLED:'true'};
 assert.deepEqual(workspaceNavigation(null,flags).map(i=>i.href),['/workspace/settings']);
 assert.ok(workspaceNavigation(['base'],{PILOT_GRADES_ENABLED:'true'}).some(i=>i.href==='/workspace/grades'));
 const none=workspaceNavigation([],flags);assert.ok(!none.some(i=>i.href.includes('homework')));assert.ok(none.some(i=>i.href==='/workspace/settings'));
 const reading=workspaceNavigation(['reading'],{PILOT_CUSTOM_TASKS_ENABLED:'true',PILOT_READING_ENABLED:'true',PILOT_PASSPORTS_ENABLED:'true'});assert.ok(reading.some(i=>i.href==='/workspace/periodic-checks'&&i.label==='定期檢核'));assert.ok(!reading.some(i=>i.href==='/workspace/newspaper'));assert.ok(!reading.some(i=>i.href==='/workspace/passports'));
 const selected=workspaceNavigation(['homework','rewards'],flags);assert.ok(selected.some(i=>i.href==='/workspace/homework'));assert.ok(selected.some(i=>i.href==='/workspace/backpacks'));
 assert.equal(activeWorkspaceNav('/workspace/backpacks/requests',selected),'/workspace/backpacks');assert.equal(activeWorkspaceNav('/workspace/not-homework',selected),null);
});
test('workspace date summaries keep absent students out of routines but do not exempt their homework',()=>{
 const students=[{id:'one',seat:1,name:'甲'},{id:'two',seat:2,name:'乙'}],absent=[{student_id:'two',absent:true}];
 const routine=dayProgress(students,[{student_id:'one',task_key:'morning_cleaning',completed:true}],absent,false,false);
 assert.equal(routine[0].total,1);assert.equal(routine[0].completed,1);assert.equal(routine[1].available,false);
 const work=homeworkProgress(students,[{id:'a'}],[{assignment_id:'a',student_id:'one',status:'pending'}]);assert.equal(work.total,2);assert.equal(work.completed,1);
 assert.equal(homeworkProgress(students,[],[]).completed,0);assert.ok(homeworkProgress(students,[],[]).note);
});
test('queue pagination preserves date, filter and other categories while refusing invalid page values',()=>{
 assert.equal(queuePage('-1'),1);assert.equal(queuePage('100001'),1);assert.equal(queuePage('3'),3);
 const href=queueHref({day:'2026-12-02',filter:'cover',homeworkPage:'4'},'cover',2);assert.ok(href.includes('day=2026-12-02'));assert.ok(href.includes('homeworkPage=4'));assert.ok(href.includes('coverPage=2'));assert.ok(href.includes('filter=cover'));
 const groups=normalizeQueue(null,{homework:1,cover:1,reward:1},{homework:true,cover:false,reward:false},false,false,randomUUID);assert.equal(groups[0].error,true);assert.equal(groups[1].error,false);
});
test('live workspace queue is tenant scoped, paginated, excludes archived work and checks pending versions before rewards',async()=>{
 const {db,teacher,login}=await testDatabase('0053'),owner=randomUUID(),other=randomUUID();
 try{
  await teacher(owner);
  const room=(await db.query<{id:string}>("select create_pilot_class_with_modules('工作台虛構班',array['homework','rewards','routines','duty']) id")).rows[0].id;
  const student=(await db.query<{id:string}>("select add_pilot_student($1,1,'工作台虛構學生') id",[room])).rows[0].id;
  const term=(await db.query<{id:string}>("select create_pilot_term($1,'工作台測試學期','2026-09-01','2027-01-20') id",[room])).rows[0].id;
  const book=(await db.query<{id:string}>("select save_pilot_workbook($1,null,'數學','習作') id",[room])).rows[0].id;
  await db.query('select save_pilot_reward_rules($1,$2,0)',[room,JSON.stringify(defaultRewardRules)]);await db.query('select configure_pilot_homework_rewards($1,true)',[room]);
  const works:string[]=[];
  for(let i=0;i<14;i++){
   const id=(await db.query<{id:string}>("select save_pilot_assignment($1,$2,'2026-11-30',null,$3,$4,true,true) id",[room,term,book,`虛構第${i+1}項`])).rows[0].id;works.push(id);
   await db.query("select set_pilot_homework_check($1,$2,$3,'pending')",[room,id,student]);
  }
  const queue=async(page=1)=>(await db.query<{v:QueueRaw}>('select get_pilot_workspace_queue($1,$2,1,1) v',[room,page])).rows[0].v;
  let q=await queue();assert.equal(q.homework.total,14);assert.equal(q.homework.rows.length,12);assert.equal((await queue(2)).homework.rows.length,2);
  await assert.rejects(db.query('select get_pilot_workspace_queue($1,0,1,1)',[room]),/Invalid queue page/);
  const task=q.homework.rows[0],review=(stamp:string,status:string)=>db.query('select review_pilot_pending_homework($1,$2,$3,$4,$5)',[room,task.assignment_id,student,stamp,status]);
  await assert.rejects(review('2000-01-01T00:00:00Z','completed'),/changed/);
  await assert.rejects(review(task.updated_at,'missing'),/Invalid homework review/);
  await review(task.updated_at,'completed');q=await queue();assert.equal(q.homework.total,13);
  const before=(await db.query('select count(*)::int n from pilot_reward_ledger where class_id=$1',[room])).rows[0];
  await assert.rejects(review(task.updated_at,'correction'),/changed/);await assert.rejects(review(task.updated_at,'completed'),/changed/);
  assert.deepEqual((await db.query('select count(*)::int n from pilot_reward_ledger where class_id=$1',[room])).rows[0],before,'stale/replayed reviews never reverse or duplicate coins');
  await db.query('select archive_pilot_workbook($1,$2,true)',[room,book]);assert.equal((await queue()).homework.total,0);
  await assert.rejects(db.query('select review_pilot_pending_homework($1,$2,$3,$4,$5)',[room,q.homework.rows[0].assignment_id,student,q.homework.rows[0].updated_at,'completed']),/changed/);
  const item=(await db.query<{id:string}>("select save_pilot_shop_item($1,null,$2,0,'虛構點歌','音','privilege','工作台核銷驗收',0,1,-1) id",[room,randomUUID()])).rows[0].id;
  const gift=(await db.query<{id:string}>("select gift_pilot_reward($1,$2,$3,$4,'虛構贈送') id",[room,student,item,randomUUID()])).rows[0].id;
  await db.query("select manage_pilot_reward($1,$2,$3,$4,1,'request','虛構申請使用')",[room,student,gift,randomUUID()]);
  const rewards=(await queue()).reward;assert.equal(rewards.total,1);assert.equal(rewards.rows[0].item_name,'虛構點歌');assert.equal(rewards.rows[0].source,'gift');
  const normalized=normalizeQueue(await queue(),{homework:1,cover:1,reward:1},{homework:true,cover:true,reward:true},true,true,randomUUID);
  assert.equal(normalized[2].tasks[0].canReview,true);assert.equal(normalized[2].tasks[0].entity,gift);
  const redeemRequest=randomUUID();await db.query("select manage_pilot_reward($1,$2,$3,$4,2,'redeem','工作台確認實際使用')",[room,student,gift,redeemRequest]);
  await db.query("select manage_pilot_reward($1,$2,$3,$4,2,'redeem','工作台確認實際使用')",[room,student,gift,redeemRequest]);
  assert.equal((await queue()).reward.total,0);assert.deepEqual((await db.query('select count(*)::int n from pilot_reward_ledger where class_id=$1',[room])).rows[0],before,'redemption and its retry never charge coins again');
  await teacher(other);await assert.rejects(queue(),/access denied/);await assert.rejects(review(task.updated_at,'completed'),/access denied/);
  await db.exec('reset role;set role anon');await assert.rejects(queue(),/permission denied/);await assert.rejects(review(task.updated_at,'completed'),/permission denied/);
  await login(owner);await db.query("select configure_pilot_modules($1,array['routines'])",[room]);assert.equal((await queue()).homework.total,0);await assert.rejects(review(task.updated_at,'completed'),/access denied/);
 }finally{await db.close();}
});
