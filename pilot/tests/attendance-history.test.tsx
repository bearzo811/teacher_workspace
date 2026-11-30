import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {attendanceMonth,attendanceHistoryLabel} from '../lib/attendance-history';
import {AttendanceHistoryMatrix} from '../app/workspace/history/attendance/view';
test('monthly attendance uses complete calendar months including leap days and independent return dates',()=>{
 assert.equal(attendanceMonth(undefined,'2026-11-30')?.month,'2026-11');
 assert.equal(attendanceMonth('2028-02','2026-11-30')?.last,'2028-02-29');
 assert.equal(attendanceMonth('2100-02','2026-11-30')?.days.length,28);
 assert.equal(attendanceMonth('2100-12','2026-11-30')?.last,'2100-12-31');
 assert.ok(attendanceMonth('2026-08','2026-11-30')?.days.includes('2026-08-28'));
 for(const value of ['','2026-00','2026-13','2026-1','1999-12','2101-01','bad'])assert.equal(attendanceMonth(value,'2026-11-30'),null,value);
});
test('history does not infer attendance from missing entries and offers no mutation controls',()=>{
 assert.equal(attendanceHistoryLabel(undefined),'未登記');assert.equal(attendanceHistoryLabel(false),'出席（已確認）');assert.equal(attendanceHistoryLabel(true),'請假');
 const html=renderToStaticMarkup(React.createElement(AttendanceHistoryMatrix,{
  days:['2026-08-28','2026-08-29','2026-08-30'],students:[{id:'s',seat:1,name:'<測試學生>',deleted_at:'2026-09-01'}],
  records:[{student_id:'s',day:'2026-08-28',absent:false},{student_id:'s',day:'2026-08-29',absent:true}],
 }));
 for(const text of ['出席（已確認）','請假','未登記','已移除','&lt;測試學生&gt;','08-28'])assert.ok(html.includes(text),text);
 assert.doesNotMatch(html,/<(form|button|input|select)\b/);
});
