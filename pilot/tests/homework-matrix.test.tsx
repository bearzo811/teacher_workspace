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
 assert.equal((html.match(/<button/g)??[]).length,1);
 assert.equal((html.match(/<select/g)??[]).length,1); // Workbook filter, never a per-cell status dropdown.
 assert.doesNotMatch(html,/role="group"/);
 assert.match(html,/目前已完成，展開修改/);
});
test('eight-assignment preview does not multiply always-visible action buttons',()=>{
 const many=Array.from({length:8},(_,i)=>({...assignments[0],id:`a${i}`,title:`作業 ${i+1}`})),students=Array.from({length:30},(_,i)=>({id:`s${i}`,seat:i+1,name:`示範${i+1}`}));
 const html=renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){}}}><HomeworkReview preview classId="demo" assignments={many} students={students} checks={[]} save={async()=>{throw Error('unexpected write');}}/></AppRouterContext.Provider>);
 assert.equal((html.match(/展開修改"/g)??[]).length,240);assert.equal((html.match(/<button/g)??[]).length,1);assert.doesNotMatch(html,/role="group"/);
});
test('empty homework matrix never renders write controls',()=>{
 const html=renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){}}}><HomeworkReview preview classId="demo" assignments={[]} students={[]} checks={[]} save={async()=>{throw Error('unexpected write');}}/></AppRouterContext.Provider>);
 assert.match(html,/沒有應繳作業/);assert.doesNotMatch(html,/<button|<table/);
});
