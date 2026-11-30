import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {historyPage,historyTerm,passportHistoryLabel,readingHistoryLabel} from '../lib/learning-history';
import {HistoryMatrices} from '../app/workspace/history/view';
const old={id:'old',name:'舊學期',start_date:'2026-09-01',end_date:'2027-01-20',active:false};
const current={...old,id:'current',active:true};
test('history selection never substitutes another term for an unknown requested term',()=>{
 assert.equal(historyTerm([old,current],undefined).term?.id,'current');
 assert.equal(historyTerm([old,current],'old').term?.id,'old');
 for(const id of ['foreign','','missing'])assert.deepEqual(historyTerm([old,current],id),{term:null,invalid:true});
 assert.equal(historyPage(undefined),1);
 for(const page of ['0','-1','1.5','1e2','10001','01',''])assert.equal(historyPage(page),null);
 assert.equal(historyPage('10000'),10000);
});
test('historical matrices preserve absence of evidence and render no mutation controls',()=>{
 assert.equal(passportHistoryLabel(undefined),'未登記');assert.equal(passportHistoryLabel(false),'未開始');
 assert.equal(readingHistoryLabel('unknown'),'紀錄需檢查');
 const html=renderToStaticMarkup(React.createElement(HistoryMatrices,{
  term:old,students:[{id:'s',seat:1,name:'歷史學生',deleted_at:'2026-11-01'}],
  plans:[{id:'p',name:'停用護照',first_week:3,last_week:5,archived:true}],
  passportChecks:[{passport_id:'p',student_id:'s',week:3,completed:true},{passport_id:'p',student_id:'s',week:4,completed:false}],
  readingChecks:[{student_id:'s',kind:'newspaper',month:'2026-09-01',status:'completed'}],passportEnabled:true,readingEnabled:true,
 }));
 for(const text of ['已移除','目前已停用','未登記','未開始','已完成','2027-01','並非當時的名冊快照'])assert.ok(html.includes(text),text);
 assert.doesNotMatch(html,/<(form|button|input|select)\b/);
 const off=renderToStaticMarkup(React.createElement(HistoryMatrices,{term:old,students:[],plans:[],passportChecks:[],readingChecks:[],passportEnabled:false,readingEnabled:false}));
 assert.doesNotMatch(off,/<table\b/);
});
