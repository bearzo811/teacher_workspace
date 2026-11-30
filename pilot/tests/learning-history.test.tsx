import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {historyPage,historyTerm,passportHistoryLabel,readingHistoryLabel,homeworkHistoryLabel,historyDay} from '../lib/learning-history';
import {ContactHistoryContent} from '../app/workspace/history/contact-book/view';
import {HomeworkHistoryTable} from '../app/workspace/history/homework/view';
import {HistoryMatrices} from '../app/workspace/history/view';
const old={id:'old',name:'舊學期',start_date:'2026-09-01',end_date:'2027-01-20',active:false};
const current={...old,id:'current',active:true};
test('contact history rejects invalid and out-of-term dates instead of silently changing dates',()=>{
 assert.equal(historyDay(old,undefined),'2026-09-01');
 assert.equal(historyDay(old,'2027-01-20'),'2027-01-20');
 for(const day of ['','2026-08-31','2027-01-21','2026-09-31','2026-9-1','bad'])assert.equal(historyDay(old,day),null,day);
});
test('contact history distinguishes unsaved and blank notes, escapes page content and never offers editing',()=>{
 const render=(notes:string|null)=>renderToStaticMarkup(React.createElement(ContactHistoryContent,{notes,assignments:[{id:'a',workbook_id:'b',content:'1–3',due_day:'2026-09-02',archived:true,blocks_break:false,blocks_shop:true}],books:[{id:'b',subject:'國語',name:'習作',archived:true}]}));
 assert.match(render(null),/沒有保存的聯絡事項/);assert.match(render(''),/內容為空白/);
 const html=render('<script>wrong()</script>\n帶剪刀');
 for(const text of ['&lt;script&gt;','帶剪刀','作業已移除','簿本已停用','不影響下課、影響商店','2026-09-02'])assert.ok(html.includes(text),text);
 assert.doesNotMatch(html,/<(script|form|button|input|select)\b/);
});
test('historical homework distinguishes every saved state from an absent record and labels removed work',()=>{
 for(const [status,label] of [['missing','未交'],['pending','待確認'],['correction','未訂正完成'],['completed','已完成']] as const)assert.equal(homeworkHistoryLabel(status),label);
 assert.equal(homeworkHistoryLabel(undefined),'未登記');assert.equal(homeworkHistoryLabel('invalid'),'紀錄需檢查');
 const html=renderToStaticMarkup(React.createElement(HomeworkHistoryTable,{
  assignments:[{id:'a',workbook_id:'b',content:'1–3',contact_day:'2026-09-01',due_day:'2026-09-02',archived:true},{id:'c',workbook_id:'b',content:'4–6',contact_day:'2026-09-02',due_day:'2026-09-03',archived:false}],
  books:[{id:'b',subject:'數學',name:'習作',archived:true}],checks:[{assignment_id:'a',status:'pending'}],
 }));
 for(const text of ['作業已移除','簿本已停用','待確認','未登記','2026-09-01','2026-09-02'])assert.ok(html.includes(text),text);
 assert.doesNotMatch(html,/<(button|input|form|select)\b/);
});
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
