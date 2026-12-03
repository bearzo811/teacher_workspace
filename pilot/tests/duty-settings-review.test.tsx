import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
import {planDuty,dutyJobIssues} from '../lib/duty';
const require=createRequire(import.meta.url);
require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};};
const {WorkSettings,basicDutyTemplate}=require('../app/workspace/duty/work-settings');
const props={students:9,onChange:()=>{},onContinue:()=>{}};
test('new classrooms start without forced jobs and cannot continue before configuring work',()=>{
 const html=renderToStaticMarkup(<WorkSettings {...props} jobs={[]}/>);
 assert.match(html,/尚未設定工作/);assert.match(html,/下一步：查看輪排/);assert.match(html,/class="primary" disabled=""/);assert.equal((html.match(/<tbody>/g)??[]).length,0);
 assert.match(html,/同組每天最多一項/);assert.match(html,/尚未儲存/);
});
test('configured work exposes names staffing and compatibility while preserving advanced weights',()=>{
 const html=renderToStaticMarkup(<WorkSettings {...props} jobs={basicDutyTemplate}/>);
 assert.equal((html.match(/<tr>/g)??[]).length,5);assert.match(html,/兼任分組/);assert.match(html,/獨立負責/);assert.doesNotMatch(html,/class="primary" disabled=""/);assert.match(html,/取代目前尚未發布/);
 assert.deepEqual(dutyJobIssues(basicDutyTemplate,6),[]);assert.ok(dutyJobIssues(basicDutyTemplate,5).length);
});
test('custom classroom names and groups drive assignments without a fixed nine-person layout',()=>{
 const jobs=[{id:'plants',name:'澆花',group:'晨間',slots:1,weight:1,exclusive:false},{id:'shelf',name:'整理書櫃',group:'午間',slots:2,weight:1,exclusive:false}];
 const students=Array.from({length:3},(_,i)=>({id:String(i),seat:i+1,name:`學生${i+1}`}));
 const result=planDuty({id:'term',name:'測試',start_date:'2026-12-07',end_date:'2026-12-11',active:true},[],students,jobs);
 assert.deepEqual(result.issues,[]);assert.equal(result.assignments.length,15);assert.equal(jobs[0].name,'澆花');
 for(const day of result.days){assert.equal(result.assignments.filter(row=>row.day===day&&row.job_id==='plants').length,1);assert.equal(result.assignments.filter(row=>row.day===day&&row.job_id==='shelf').length,2);}
});
