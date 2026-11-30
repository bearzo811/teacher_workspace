import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {RoutineHistoryTable} from '../app/workspace/history/routines/view';
test('task history preserves term boundaries, explicit cancellation and disabled return days without mutation controls',()=>{
 const html=renderToStaticMarkup(React.createElement(RoutineHistoryTable,{
  regular:[{day:'2026-09-01',term_id:'a',task_key:'morning_cleaning',completed:true},{day:'2026-09-01',term_id:'b',task_key:'morning_cleaning',completed:false}],
  returns:[{day:'2026-08-28',task_key:'summer_homework_submitted',completed:true}],terms:[{id:'a',name:'原學期'},{id:'b',name:'另一個學期'}],returnDays:[{day:'2026-08-28',label:'<返校日>',enabled:false}],
 }));
 for(const text of ['原學期','另一個學期','未完成（已登記）','已完成','交暑假作業','目前已關閉','&lt;返校日&gt;'])assert.ok(html.includes(text),text);
 assert.ok(html.indexOf('2026-09-01')<html.indexOf('2026-08-28'));
 assert.doesNotMatch(html,/<(form|input|button|select)\b/);
 const empty=renderToStaticMarkup(React.createElement(RoutineHistoryTable,{regular:[],returns:[],terms:[],returnDays:[]}));assert.match(empty,/不推定為未完成/);assert.doesNotMatch(empty,/<table/);
});
