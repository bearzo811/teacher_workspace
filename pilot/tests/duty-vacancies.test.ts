import test from 'node:test';
import assert from 'node:assert/strict';
import {dutyVacancies} from '../lib/duty-vacancies';
test('absent student with uncovered work remains visible while awaiting a volunteer, without creating a cover',()=>{
 const students=[{id:'b',seat:2,name:'乙'},{id:'a',seat:1,name:'甲'},{id:'x',seat:3,name:'停用',deleted_at:'now'}],away=students.map(s=>({student_id:s.id,absent:true})),jobs=students.map(s=>({id:s.id,student_id:s.id,job_name:`工作${s.id}`}));
 assert.deepEqual(dutyVacancies(students,away,jobs,[]).map(r=>r.studentId),['a','b']);
 assert.deepEqual(dutyVacancies(students,away,jobs,[{assignment_id:'a'}]).map(r=>r.studentId),['b']);
 assert.deepEqual(dutyVacancies(students,[],jobs,[]),[]);assert.deepEqual(dutyVacancies(students,away,[],[]),[]);
 assert.equal(jobs.length,3);
});
