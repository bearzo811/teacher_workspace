import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
const require=createRequire(import.meta.url);
require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};};
const {RoutineReview}=require('../app/workspace/routines/review');
const students=[{id:'a',seat:1,name:'<學生甲>'},{id:'b',seat:2,name:'乙'}];
const props={classId:'c',termId:'t',day:'2026-12-03',students,records:[],absences:[],contactReady:true,preview:true};
test('routine matrix shares student rows and excludes absences without erasing their saved completion',()=>{
 const html=renderToStaticMarkup(<RoutineReview {...props} records={[{student_id:'a',task_key:'morning_cleaning',completed:true},{student_id:'b',task_key:'lunch_brushing',completed:true}]} absences={[{student_id:'b',absent:true}]}/>);
 assert.equal((html.match(/scope="row"/g)??[]).length,2);assert.equal((html.match(/aria-pressed=/g)??[]).length,4);
 assert.match(html,/&lt;學生甲&gt;/);assert.match(html,/已完成（保留）/);assert.match(html,/請假/);assert.match(html,/1／1/);assert.match(html,/0／1/);assert.doesNotMatch(html,/<form|<select/);
});
test('missing contact book blocks only new copied checks and leaves cancellation available',()=>{
 const html=renderToStaticMarkup(<RoutineReview {...props} contactReady={false} records={[{student_id:'a',task_key:'contact_book_copied',completed:true}]}/>);
 assert.equal((html.match(/<button[^>]*aria-pressed=[^>]*disabled=""/g)??[]).length,1);assert.match(html,/未開放/);assert.match(html,/既有紀錄仍可取消/);assert.equal((html.match(/aria-pressed="true"/g)??[]).length,1);
});
test('routine matrix retains all 30 students and has an honest empty state',()=>{
 assert.match(renderToStaticMarkup(<RoutineReview {...props} students={[]}/>),/尚無使用中學生/);
 const html=renderToStaticMarkup(<RoutineReview {...props} students={Array.from({length:30},(_,i)=>({id:String(i),seat:i+1,name:`學生${i+1}`}))}/>);
 assert.equal((html.match(/scope="row"/g)??[]).length,30);assert.equal((html.match(/aria-pressed=/g)??[]).length,120);
});

test('return days share the regular student matrix but expose only their two existing tasks',()=>{
 const html=renderToStaticMarkup(<RoutineReview {...props} termId="" returnDay contactReady={false}/>);
 assert.match(html,/交暑假作業/);assert.match(html,/上午打掃/);assert.doesNotMatch(html,/抄聯絡簿|午餐刷牙|中午打掃|尚未建立/);assert.equal((html.match(/aria-pressed=/g)??[]).length,4);
});
