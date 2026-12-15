import test from 'node:test';
import assert from 'node:assert/strict';
import {demoHomework} from '../lib/demo-homework';
import {parseDemoClassroom,type DemoClassroom} from '../lib/demo-classroom';
const room:DemoClassroom={name:'虛構驗收班',students:['測試甲','測試乙'],modules:['base','contact','homework'],setup:{term:{name:'上學期',start:'2026-08-31',end:'2027-01-22'}},assignments:{'2026-12-11':[{id:'a',book:'國語／國習',content:'12–15頁',removed:false},{id:'b',book:'國語／國習',content:'已移除',removed:true}]}};
test('first-use homework retains its class and assignments, skipping weekends and removed items',()=>{const result=demoHomework(room);assert.deepEqual(result.students.map(s=>s.name),room.students);assert.equal(result.assignments.length,1);assert.equal(result.assignments[0].due_day,'2026-12-14');assert.equal(result.assignments[0].title,'國語／國習 12–15頁');assert.equal(demoHomework({...room,setup:{}}).assignments.length,0);});
test('preview status survives class parsing without accepting invalid statuses',()=>{const state={...room,homeworkChecks:[{assignment_id:'a',student_id:'demo-roster-1',status:'pending'}]};assert.deepEqual(parseDemoClassroom(JSON.stringify(state))?.homeworkChecks,state.homeworkChecks);assert.equal(parseDemoClassroom(JSON.stringify({...state,homeworkChecks:[{assignment_id:'a',student_id:'s',status:'bogus'}]})),null);});
