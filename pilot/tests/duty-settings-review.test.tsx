import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import {renderToStaticMarkup} from 'react-dom/server';
import {planDuty} from '../lib/duty';
import {dutyPeriods,periodJobs,periodIssues,basicDutyTemplate,bundledLunchTemplate} from '../lib/duty-work-settings';
import {testDatabase} from './helpers/database';
const require=createRequire(import.meta.url);
require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};};
const {WorkSettings}=require('../app/workspace/duty/work-settings');
const props={students:9,onChange:()=>{},onContinue:()=>{}};
test('new classroom settings start without forced periods, show optional examples and block incomplete setup',()=>{
 const html=renderToStaticMarkup(<WorkSettings {...props} jobs={[]}/>);
 assert.match(html,/先新增時段/);assert.match(html,/下一步：查看輪排/);assert.match(html,/class="primary" disabled=""/);assert.match(html,/尚未儲存/);assert.doesNotMatch(html,/兼任分組|負擔權重/);
 const configured=renderToStaticMarkup(<WorkSettings {...props} jobs={basicDutyTemplate}/>);
 assert.match(configured,/早自習打掃/);assert.equal((configured.match(/aria-expanded="false"/g)??[]).length,4);assert.doesNotMatch(configured,/當天不安排其他時段工作|工作負擔 <select/);assert.equal((configured.match(/需要幾人/g)??[]).length,5);assert.doesNotMatch(configured,/class="primary" disabled=""/);
});
test('periods preserve stable role IDs, staffing, weights and exclusive flags through an edit round trip',()=>{
 assert.deepEqual(periodJobs(dutyPeriods(bundledLunchTemplate)),bundledLunchTemplate);
 const periods=dutyPeriods([...basicDutyTemplate,...bundledLunchTemplate]);assert.equal(periods.length,2);assert.equal(periods[1].roles[1].tasks.length,2);
 periods[0].name='晨間清潔';const jobs=periodJobs(periods);assert.equal(jobs[0].id,'sweep');assert.equal(jobs[0].group,'晨間清潔');assert.equal(jobs[4].exclusive,true);
 assert.deepEqual(periodIssues(periods,9),[]);assert.ok(periodIssues(periods,5).length);
 assert.ok(periodIssues([{...periods[0],roles:[]}],9).some(message=>message.includes('尚無工作')));
 assert.ok(periodIssues([{...periods[0],name:'重複'},{...periods[1],name:'重複'}],9).some(message=>message.includes('不能重複')));
 const incomplete=structuredClone(periods);incomplete[0].roles[0].tasks.push('');assert.ok(periodIssues(incomplete,9).some(message=>message.includes('未填寫')));
 incomplete[0].roles[0].tasks=['長'.repeat(61)];assert.ok(periodIssues(incomplete,9).some(message=>message.includes('60 字')));
});
test('custom periods schedule combined work as one atomic role and retain all nine legacy lunch combinations',()=>{
 const students=Array.from({length:9},(_,i)=>({id:String(i),seat:i+1,name:`學生${i+1}`}));
 const jobs=[...basicDutyTemplate,...bundledLunchTemplate],term={id:'term',name:'測試',start_date:'2026-12-07',end_date:'2026-12-18',active:true};
 const result=planDuty(term,[],students,jobs);assert.deepEqual(result.issues,[]);
 for(const day of result.days){const rows=result.assignments.filter(row=>row.day===day);assert.equal(rows.length,15);
 const lunch=rows.filter(row=>row.job_id.startsWith('lunch-'));assert.equal(lunch.length,9);assert.equal(new Set(lunch.map(row=>row.student_id)).size,9);
 const board=lunch.find(row=>row.job_id==='lunch-board')!;assert.equal(rows.filter(row=>row.student_id===board.student_id).length,1);
 }
});
test('existing publication contract persists period names and combined jobs, keeps history and rejects cross-class publication',async()=>{
 const {db,teacher}=await testDatabase('0055'),owner=randomUUID(),other=randomUUID();
 try{await teacher(owner);const room=(await db.query<{id:string}>("select create_pilot_class_with_modules('工作組合測試',array['duty']) id")).rows[0].id;
 const roster=[] as {id:string;seat:number;name:string}[];for(let i=1;i<=3;i++){const id=(await db.query<{id:string}>('select add_pilot_student($1,$2,$3) id',[room,i,`示範${i}`])).rows[0].id;roster.push({id,seat:i,name:`示範${i}`});}
 const term=(await db.query<{id:string}>("select create_pilot_term($1,'測試學期','2026-12-07','2026-12-11') id",[room])).rows[0].id;
 const jobs=[{id:'bundle',name:'餐桶＋掃前',group:'午餐準備與整理',slots:1,weight:2,exclusive:false},{id:'plants',name:'澆花',group:'早自習',slots:1,weight:1,exclusive:false}];
 const schedule=planDuty({id:term,name:'測試學期',start_date:'2026-12-07',end_date:'2026-12-11',active:true},[],roster,jobs).assignments;
 const publish=(specs=jobs)=>db.query('select publish_pilot_duty_plan($1,$2,$3,$4,$5,$6,0,$7)',[room,term,'2026-12-07',JSON.stringify(specs),JSON.stringify(schedule),JSON.stringify(roster),randomUUID()]);
 await publish();const month=(await db.query<{v:{assignments:{job_name:string;group:string}[]}}>("select get_pilot_duty_month($1,$2,'2026-12-01') v",[room,term])).rows[0].v;
 assert.equal(month.assignments.filter(row=>row.job_name==='餐桶＋掃前').length,5);assert.ok(month.assignments.some(row=>row.group==='早自習'));
 const planning=(await db.query<{v:{jobs:unknown}}>("select get_pilot_duty_planning($1,$2,'2026-12-07') v",[room,term])).rows[0].v;assert.deepEqual(planning.jobs,jobs);
 await teacher(other);await assert.rejects(publish(),/access denied/);
 }finally{await db.close();}
});
test('published monthly view preserves historical names, scopes work periods and renders real empty states',()=>{
 const {PublishedDutyReview}=require('../app/workspace/duty/published-review');
 const data={days:['2026-12-07','2026-12-08'],assignments:[{id:'1',day:'2026-12-07',student_id:'a',student_name:'甲',job_id:'role',job_name:'餐桶＋掃前',group:'午餐',slot:1},{id:'2',day:'2026-12-08',student_id:'b',student_name:'乙',job_id:'role',job_name:'餐桶＋掃中',group:'午餐',slot:1},{id:'3',day:'2026-12-07',student_id:'b',student_name:'乙',job_id:'sweep',job_name:'掃地',group:'早自習',slot:1}]};
 const html=renderToStaticMarkup(<PublishedDutyReview data={data} today="2026-12-07"/>);
 assert.match(html,/餐桶＋掃前/);assert.match(html,/餐桶＋掃中/);assert.match(html,/今天/);assert.equal((html.match(/scope="row"/g)??[]).length,2);assert.match(html,/早自習/);assert.doesNotMatch(html,/發布值日表/);
 assert.match(renderToStaticMarkup(<PublishedDutyReview data={{days:[],assignments:[]}} today="2026-12-07"/>),/沒有上課日/);
 assert.match(renderToStaticMarkup(<PublishedDutyReview data={{days:['2026-12-07'],assignments:[]}} today="2026-12-07"/>),/尚未發布/);
});
