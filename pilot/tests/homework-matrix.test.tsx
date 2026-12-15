import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
const require=createRequire(import.meta.url);
// This is a semantic render check only; CSS and real keyboard/layout need a browser.
require.extensions['.css']=(module)=>{module.exports={__esModule:true,default:new Proxy({},{get:(_target,key)=>String(key)})};};
const {HomeworkReview}=require('../app/workspace/homework/review');
const {AppRouterContext}=require('next/dist/shared/lib/app-router-context.shared-runtime');
const assignments=[{id:'a',title:'國語習作',contact_day:'2026-12-01',due_day:'2026-12-02'},{id:'b',title:'數學習作',contact_day:'2026-12-01',due_day:'2026-12-02'}];
test('homework matrix keeps all students and assignments but hides editing choices until requested',()=>{
 let writes=0;
 const students=Array.from({length:30},(_,i)=>({id:`s${i}`,seat:i+1,name:i===29?'<長姓名&學生>':`示範${i+1}`}));
 const html=renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){}}}><HomeworkReview preview classId="demo" assignments={assignments} students={students} checks={[{assignment_id:'a',student_id:'s0',status:'completed'}]} save={async()=>{writes++;return {ok:true,message:'saved'};}}/></AppRouterContext.Provider>);
 assert.equal(writes,0);assert.doesNotMatch(html,/>儲存<|下一頁|上一頁/);
 assert.match(html,/國語習作/);assert.match(html,/數學習作/);assert.match(html,/&lt;長姓名&amp;學生&gt;/);
 assert.equal((html.match(/展開修改"/g)??[]).length,60);
 assert.equal((html.match(/<button/g)??[]).length,3);
 assert.equal((html.match(/<select/g)??[]).length,0); // Daily review shows all books.
 assert.doesNotMatch(html,/role="group"/);
 assert.match(html,/目前已完成，展開修改/);
});
test('eight-assignment preview does not multiply always-visible action buttons',()=>{
 const many=Array.from({length:8},(_,i)=>({...assignments[0],id:`a${i}`,title:`作業 ${i+1}`})),students=Array.from({length:30},(_,i)=>({id:`s${i}`,seat:i+1,name:`示範${i+1}`}));
 const html=renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){}}}><HomeworkReview preview classId="demo" assignments={many} students={students} checks={[]} save={async()=>{throw Error('unexpected write');}}/></AppRouterContext.Provider>);
 assert.equal((html.match(/展開修改"/g)??[]).length,240);assert.equal((html.match(/<button/g)??[]).length,3);assert.doesNotMatch(html,/role="group"/);
});
test('empty homework matrix never renders write controls',()=>{
 const html=renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){}}}><HomeworkReview preview classId="demo" assignments={[]} students={[]} checks={[]} save={async()=>{throw Error('unexpected write');}}/></AppRouterContext.Provider>);
 assert.match(html,/沒有應繳作業/);assert.doesNotMatch(html,/<button|<table/);
});
test('workbook overview includes completion percentage, distinct dates and editable statuses using the existing formula',()=>{
 const items=Array.from({length:5},(_,i)=>({id:`a${i}`,title:`頁數${i}`,contact_day:'2026-11-01',due_day:i===4?'2027-01-01':'2026-11-02',workbook:'國語習作'}));
 const checks=['completed','pending','correction','missing','completed'].map((status,i)=>({assignment_id:`a${i}`,student_id:'s',status}));
 const html=renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){}}}><HomeworkReview preview completion={{cutoff:'2026-12-02'}} classId="demo" assignments={items} students={[{id:'s',seat:1,name:'示範'}]} checks={checks} save={async()=>{throw Error('unexpected write');}}/></AppRouterContext.Provider>);
 assert.match(html,/完成率/);assert.match(html,/25%/);assert.match(html,/繳交 11\/02/);assert.doesNotMatch(html,/頁數4/);
 assert.equal((html.match(/展開修改"/g)??[]).length,4);
});
test('readonly workbook history never offers state editing or quick review',()=>{
 const html=renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){}}}><HomeworkReview preview readOnly completion={{cutoff:'2026-12-02'}} classId="demo" assignments={assignments} students={[{id:'s',seat:1,name:'示範'}]} checks={[]} save={async()=>{throw Error('unexpected write');}}/></AppRouterContext.Provider>);
 assert.match(html,/唯讀紀錄/);assert.match(html,/0%/);assert.doesNotMatch(html,/展開修改|快速檢核|<select/);
});

test('current workbook without cutoff includes every assignment and omits handed-in summaries',()=>{
 const items=[{...assignments[0],due_day:'2026-01-01'},{...assignments[1],due_day:'2027-01-01'}];
 const html=renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){}}}><HomeworkReview preview completion={{}} classId="demo" assignments={items} students={[{id:'s',seat:1,name:'示範'}]} checks={[{assignment_id:'a',student_id:'s',status:'completed'}]} save={async()=>{throw Error('unexpected write');}}/></AppRouterContext.Provider>);
 assert.match(html,/50%/);assert.equal((html.match(/展開修改"/g)??[]).length,2);assert.doesNotMatch(html,/>已交 /);assert.match(html,/作業表上方橫向捲軸/);assert.match(html,/向右查看作業/);
});

test('only columns completed by the entire class collapse and keep editing accessible',()=>{
 const students=[{id:'s1',seat:1,name:'甲'},{id:'s2',seat:2,name:'乙'}];
 const checks=[{assignment_id:'a',student_id:'s1',status:'completed'},{assignment_id:'a',student_id:'s2',status:'completed'},{assignment_id:'b',student_id:'s1',status:'completed'},{assignment_id:'b',student_id:'s2',status:'pending'}];
 const render=(completion:object|undefined)=>renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){}}}><HomeworkReview preview completion={completion} classId="demo" assignments={assignments} students={students} checks={checks} save={async()=>{throw Error('unexpected write');}}/></AppRouterContext.Provider>);
 const overview=render({});assert.equal((overview.match(/data-compact="true"/g)??[]).length,1);assert.match(overview,/1 \* var\(--assignment-width\) \+ 1 \* var\(--compact-width\)/);assert.equal((overview.match(/展開修改"/g)??[]).length,4);assert.match(overview,/待確認/);
 assert.doesNotMatch(render(undefined),/data-compact="true"/);
});


test('daily extension only enables due students; exempt stays editable and workbook keeps all history',()=>{
 const students=[{id:'s1',seat:1,name:'甲'},{id:'s2',seat:2,name:'乙'},{id:'s3',seat:3,name:'丙'}];
 const items=[{...assignments[0],due_day:'2026-12-01',exceptions:[{assignment_id:'a',student_id:'s1',kind:'extended',due_day:'2026-12-02',version:1}]},{...assignments[1],exceptions:[{assignment_id:'b',student_id:'s2',kind:'extended',due_day:'2026-12-03',version:1},{assignment_id:'b',student_id:'s3',kind:'exempt',due_day:null,version:1}]}];
 const render=(daily:boolean)=>renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){}}}><HomeworkReview preview day={daily?'2026-12-02':undefined} completion={daily?undefined:{}} classId="demo" assignments={items} students={students} checks={[]} save={async()=>{throw Error('unexpected write');}}/></AppRouterContext.Provider>);
 const daily=render(true);assert.equal((daily.match(/非本日應繳/g)??[]).length,3);assert.equal((daily.match(/展開修改"/g)??[]).length,3);assert.match(daily,/目前免做，展開修改/);assert.match(daily,/已交 0／1/);assert.doesNotMatch(daily,/2 號 乙，國語習作，目前未交，展開修改/);
 const workbook=render(false);assert.equal((workbook.match(/展開修改"/g)??[]).length,6);assert.doesNotMatch(workbook,/非本日應繳/);
});

test('daily missing sidebar excludes handed-in, exempt and future individual work; workbook has no sidebar',()=>{
 const roster=Array.from({length:5},(_,i)=>({id:`s${i}`,seat:i+1,name:`學生${i+1}`}));
 const tasks=[{...assignments[0],exceptions:[{assignment_id:'a',student_id:'s3',kind:'exempt',due_day:null,version:1},{assignment_id:'a',student_id:'s4',kind:'extended',due_day:'2026-12-03',version:1}]}];
 const checks=[{assignment_id:'a',student_id:'s1',status:'pending'},{assignment_id:'a',student_id:'s2',status:'correction'}];
 function render(completion?:{}){return renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){}}}><HomeworkReview preview classId="demo" assignments={tasks} students={roster} checks={checks} save={async()=>({ok:true,message:'saved'})} day="2026-12-02" completion={completion}/></AppRouterContext.Provider>);}
 const html=render(),sidebar=html.slice(html.indexOf('<aside'));
 assert.match(sidebar,/1 學生1/);for(const n of [2,3,4,5])assert.doesNotMatch(sidebar,new RegExp(`學生${n}`));assert.doesNotMatch(render({}),/<aside/);
});
