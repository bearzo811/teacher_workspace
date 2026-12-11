import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
const require=createRequire(import.meta.url);
require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};};
const {ReadingReview}=require('../app/workspace/reading/review');
const months=['2026-11-01','2026-12-01'];
const students=[{id:'a',seat:1,name:'<長姓名&學生>'}];
function render(roster=students,list=months){return renderToStaticMarkup(<ReadingReview classId="c" termId="t" students={roster} months={list} checks={[{student_id:'a',kind:'newspaper',month:'2026-11-01',status:'missing_parent'},{student_id:'a',kind:'reflection',month:'2026-11-01',status:'completed'}]} today="2026-12-02" preview/>);}
test('reading review keeps one matrix, separate reading state, escaped names and distinct due months without per-cell forms',()=>{
 const html=render();assert.equal((html.match(/<table/g)??[]).length,1);assert.match(html,/&lt;長姓名&amp;學生&gt;/);assert.doesNotMatch(html,/缺家長/);assert.match(html,/已完成/);assert.match(html,/已到期/);assert.match(html,/尚未到期/);assert.doesNotMatch(html,/aria-pressed="true">讀報/);assert.doesNotMatch(html,/<select|<form|選擇狀態/);assert.match(html,/role="checkbox"/);
});
test('reading review handles empty roster, no months and thirty students without cropping',()=>{
 assert.match(render([]),/尚無使用中學生/);assert.match(render(students,[]),/沒有需要追蹤/);
 const html=render(Array.from({length:30},(_,i)=>({id:`s${i}`,seat:i+1,name:`學生${i+1}`})));
 assert.equal((html.match(/scope="row"/g)??[]).length,30);assert.match(html,/學生30/);
});

test('newspaper is separate from reflection and never shows the other kind state',()=>{const html=renderToStaticMarkup(<ReadingReview kind="newspaper" classId="c" termId="t" students={students} months={months} checks={[{student_id:'a',kind:'newspaper',month:'2026-11-01',status:'missing_parent'},{student_id:'a',kind:'reflection',month:'2026-11-01',status:'completed'}]} today="2026-12-02" preview/>);assert.doesNotMatch(html,/缺家長/);assert.match(html,/aria-checked="false"/);assert.doesNotMatch(html,/>已完成<|閱讀心得檢核|<div hidden/);});
