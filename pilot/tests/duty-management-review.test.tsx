import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
import {makeupChoices,canCompleteMakeup,type MakeupReview,type CoverReview} from '../lib/duty-reviews';
const require=createRequire(import.meta.url);
const {AppRouterContext}=require('../node_modules/next/dist/shared/lib/app-router-context.shared-runtime');
const render=(element:React.ReactNode)=>renderToStaticMarkup(<AppRouterContext.Provider value={{refresh:()=>{}}}>{element}</AppRouterContext.Provider>);
require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};};
const {CoverReviewList}=require('../app/workspace/duty/covers/review'),{MakeupReviewList}=require('../app/workspace/duty/makeups/review');
const debt:MakeupReview={id:'d',version:1,term_id:'t',status:'pending',source_day:'2026-12-01',student_name:'<甲>',helper_name:'乙',helper_student_id:'b',absent_student_id:'a',job_name:'掃地',job_id:'sweep',weight:1,scheduled_day:null,schedule_current:false,note:''};
test('automatic cover review removes approval controls and distinguishes repayment from coin rewards',()=>{
 const records:CoverReview[]=[{id:'c',version:1,day:'2026-12-04',status:'claimed',helper:'<甲>',absent:'乙',coins:0,jobs:['擦黑板'],source:'repayment'},{id:'v',version:1,day:'2026-12-04',status:'claimed',helper:'丙',absent:'丁',coins:3,jobs:['掃地'],source:'volunteer'},{id:'done',version:2,day:'2026-12-03',status:'approved',helper:'丙',absent:'丁',coins:3,jobs:['掃地'],source:'volunteer'}];
 const html=render(<CoverReviewList classId="class" records={records} automatic preview/>);assert.match(html,/&lt;甲&gt;/);assert.match(html,/補做，抵一項/);assert.match(html,/等中午打掃完成/);assert.match(html,/已處理/);assert.doesNotMatch(html,/>確認完成</);assert.equal((html.match(/scope="row"/g)??[]).length,3);
 assert.match(render(<CoverReviewList classId="class" records={[]} automatic preview/>),/沒有待處理代班/);
});
test('makeup UI does not ask the teacher to select the work a second time in automatic mode',()=>{
 const html=render(<MakeupReviewList classId="class" records={[{...debt,auto_day:'2026-12-04'}]} slots={[]} today="2026-12-04" automatic preview/>);assert.match(html,/今日補做/);assert.match(html,/免除/);assert.doesNotMatch(html,/<button[^>]*>安排</);assert.doesNotMatch(html,/>確認完成</);
 assert.match(render(<MakeupReviewList classId="class" records={[]} slots={[]} today="2026-12-04" automatic preview/>),/沒有欠的工作/);
});
test('manual legacy choices still obey dates helper term and job; completion requires current actual work',()=>{
 const slots=[{id:'yes',day:'2026-12-05',job_id:'sweep',job_name:'掃地',student_id:'b'},{id:'past',day:'2026-12-04',job_id:'sweep',job_name:'掃地',student_id:'b'},{id:'other',day:'2026-12-05',job_id:'board',job_name:'擦黑板',student_id:'b'}];
 assert.deepEqual(makeupChoices(debt,slots,'t','2026-12-04').map(slot=>slot.id),['yes']);assert.deepEqual(makeupChoices(debt,slots,'other','2026-12-04'),[]);
 assert.equal(canCompleteMakeup({...debt,status:'scheduled',scheduled_day:'2026-12-04',schedule_current:true},'2026-12-04'),true);assert.equal(canCompleteMakeup({...debt,status:'scheduled',scheduled_day:'2026-12-04'},'2026-12-04'),false);
});
test('unified page keeps today completed covers visible and queue orders oldest first without confirmation controls',()=>{
 const {RepaymentQueue}=require('../app/workspace/duty/repayment-queue');
 const html=render(<RepaymentQueue records={[{...debt,id:'new',student_name:'新欠',created_at:'2026-12-03T00:00:00Z'},{...debt,id:'old',student_name:'最早',created_at:'2026-12-01T00:00:00Z',auto_day:'2026-12-04'},{...debt,id:'done',status:'completed',student_name:'已抵銷'}]}/>);
 assert.ok(html.indexOf('最早')<html.indexOf('新欠'));assert.doesNotMatch(html,/已抵銷|<button|<form/);assert.match(html,/今天補做中/);
 const covers=render(<CoverReviewList classId="class" today="2026-12-04" automatic preview records={[{id:'c',version:2,day:'2026-12-04',status:'approved',helper:'今日完成者',absent:'乙',coins:3,jobs:['掃地']}]}/>);
 assert.match(covers,/今日完成者/);assert.doesNotMatch(covers,/<details|確認完成/);
});
