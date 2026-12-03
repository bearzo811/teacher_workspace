import test from 'node:test';
import assert from 'node:assert/strict';
import {planRotatingDuty,simpleDutyJobs,frequencyFromJobs,simpleDutyIssues,rotationIndexes,type DutyFrequency} from '../lib/duty-rotation';
const students=Array.from({length:4},(_,i)=>({id:`s${i}`,seat:i+1,name:`學生${i}`}));
const jobs=[{id:'sweep',name:'掃地',slots:1,group:'old',weight:9,exclusive:true},{id:'mop',name:'拖地',slots:1,group:'other',weight:2,exclusive:false}];
const term={id:'term',name:'測試',start_date:'2026-12-07',end_date:'2027-02-05',active:true};
function signature(plan:ReturnType<typeof planRotatingDuty>,day:string){return plan.assignments.filter(row=>row.day===day).map(row=>`${row.job_id}:${row.student_id}`).sort();}
test('daily weekly monthly and fixed rotation follow school days and retain staffing',()=>{
 for(const frequency of ['daily','weekly','monthly','term'] as DutyFrequency[]){
 const result=planRotatingDuty(term,[{day:'2026-12-08',is_school_day:false,note:'放假'},{day:'2026-12-12',is_school_day:true,note:'補課'}],students,jobs,frequency);
 assert.deepEqual(result.issues,[]);assert.ok(!result.days.includes('2026-12-08'));assert.ok(result.days.includes('2026-12-12'));
 for(const day of result.days){const rows=result.assignments.filter(row=>row.day===day);assert.equal(rows.length,2);assert.equal(new Set(rows.map(row=>row.student_id)).size,2);}
 if(frequency==='weekly')assert.deepEqual(signature(result,'2026-12-07'),signature(result,'2026-12-12'));
 if(frequency==='monthly')assert.deepEqual(signature(result,'2026-12-07'),signature(result,'2026-12-31'));
 if(frequency==='term')assert.deepEqual(signature(result,result.days[0]),signature(result,result.days.at(-1)!));
 if(frequency==='daily')assert.notDeepEqual(signature(result,'2026-12-07'),signature(result,'2026-12-09'));
 assert.equal(frequencyFromJobs(simpleDutyJobs(jobs,frequency)),frequency);
 }
});
test('weekly and monthly change at calendar boundaries, daily totals stay balanced',()=>{
 const weekly=planRotatingDuty(term,[],students,jobs,'weekly');assert.notDeepEqual(signature(weekly,'2026-12-11'),signature(weekly,'2026-12-14'));
 const monthly=planRotatingDuty(term,[],students,jobs,'monthly');assert.notDeepEqual(signature(monthly,'2026-12-31'),signature(monthly,'2027-01-01'));
 const daily=planRotatingDuty(term,[],students,jobs,'daily'),counts=students.map(student=>daily.assignments.filter(row=>row.student_id===student.id).length);assert.ok(Math.max(...counts)-Math.min(...counts)<=1);
 const indexes=rotationIndexes(weekly.assignments,0,'weekly');assert.equal(indexes.length,5);assert.ok(indexes.every(i=>weekly.assignments[i].student_id===weekly.assignments[0].student_id));
});
test('simple planner rejects excess staffing and leaves fixed-term idle students visible in results',()=>{
 assert.ok(simpleDutyIssues([{...jobs[0],slots:5}],4).length);assert.ok(simpleDutyIssues([{...jobs[0],name:''}],4).length);
 const fixed=planRotatingDuty(term,[],students,[jobs[0]],'term');assert.deepEqual(fixed.issues,[]);assert.equal(new Set(fixed.assignments.map(row=>row.student_id)).size,1);
 assert.equal(jobs[0].weight,9);assert.equal(jobs[0].group,'old');
});
