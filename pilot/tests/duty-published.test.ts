import test from 'node:test';
import assert from 'node:assert/strict';
import {planDuty,type DutyJob} from '../lib/duty';
import {preservePublishedDuty,publishedDutyDays} from '../lib/duty-published';
const room='86000000-0000-4000-8000-000000000001',termId='86000000-0000-4000-8000-000000000002';
function fixture(){
 const students=Array.from({length:3},(_,i)=>({id:`86000000-0000-4000-8000-00000000001${i}`,seat:i+1,name:`虛構${i}`}));
 const jobs:DutyJob[]=[{id:'clean',name:'掃地',group:'clean',slots:2,weight:2,exclusive:false},{id:'board',name:'黑板',group:'clean',slots:1,weight:3,exclusive:true},{id:'carry',name:'餐桶',group:'carry',slots:2,weight:1,exclusive:false}];
 const term={id:termId,name:'虛構學期',start_date:'2026-12-28',end_date:'2027-01-05',active:true};
 const context={term,starts_on:'2026-12-29',revision:1,jobs,students,overrides:[]};
 const schedule=planDuty(term,[],students,jobs).assignments;
 const left=schedule.find(r=>r.day===context.starts_on&&r.job_id==='clean'&&r.slot===1)!,right=schedule.find(r=>r.day===context.starts_on&&r.job_id==='clean'&&r.slot===2)!;
 [left.student_id,right.student_id]=[right.student_id,left.student_id];
 const plans=[{id:'86000000-0000-4000-8000-000000000003',class_id:room,term_id:termId,revision:1,effective_from:term.start_date,jobs}];
 const months=['2026-12','2027-01'].map(month=>({month,data:{term:{...term,class_id:room},days:[...new Set(schedule.filter(r=>r.day.startsWith(month)).map(r=>r.day))],assignments:schedule.filter(r=>r.day.startsWith(month)).map(r=>({...r,job_name:jobs.find(j=>j.id===r.job_id)!.name,group:jobs.find(j=>j.id===r.job_id)!.group}))}}));
 return {context,plans,months,schedule};
}
const canonical=(rows:unknown[])=>rows.map(r=>JSON.stringify(r)).sort();
test('published duty keeps manual choices, crosses months and excludes work before the selected date',()=>{
 const f=fixture(),before=structuredClone(f),result=preservePublishedDuty(room,f.context,f.plans,[...f.months].reverse());
 assert.equal(result.error,undefined);assert.deepEqual(result.days,publishedDutyDays(f.context));
 assert.deepEqual(canonical(result.assignments!),canonical(f.schedule.filter(r=>r.day>=f.context.starts_on)));
 assert.deepEqual(f,before,'input records remain untouched');
 const automatic=planDuty({...f.context.term,start_date:f.context.starts_on},[],f.context.students,f.context.jobs).assignments;
 assert.notDeepEqual(canonical(result.assignments!),canonical(automatic),'preserving must not silently regenerate a different arrangement');
});
test('published duty refuses partial months, missing slots, stale versions and foreign scope',()=>{
 const f=fixture();
 const cases=[
  ()=>preservePublishedDuty(room,f.context,f.plans,f.months.slice(1)),
  ()=>preservePublishedDuty(room,{...f.context,revision:2},f.plans,f.months),
  ()=>preservePublishedDuty(room,f.context,[{...f.plans[0],class_id:termId}],f.months),
  ()=>preservePublishedDuty(room,f.context,[f.plans[0],f.plans[0]],f.months),
  ()=>{const months=structuredClone(f.months);months[1].data.assignments.pop();return preservePublishedDuty(room,f.context,f.plans,months);},
  ()=>{const months=structuredClone(f.months);months[1].data.assignments.push(months[1].data.assignments[0]);return preservePublishedDuty(room,f.context,f.plans,months);},
  ()=>{const months=structuredClone(f.months);months[1].data.days.pop();return preservePublishedDuty(room,f.context,f.plans,months);},
  ()=>{const months=structuredClone(f.months);months[1].data.term.class_id=termId;return preservePublishedDuty(room,f.context,f.plans,months);},
 ];
 for(const attempt of cases){const result=attempt();assert.ok(result.error);assert.equal(result.assignments,undefined,'no partial preview may be saved');}
});
test('published duty detects changed staffing, incompatible jobs and exclusive work conflicts',()=>{
 const f=fixture(),months=structuredClone(f.months);
 months[1].data.assignments[0].student_id='86000000-0000-4000-8000-000000000099';
 assert.ok(preservePublishedDuty(room,f.context,f.plans,months).error);
 const changed=[{...f.plans[0],jobs:f.context.jobs.map(j=>({...j,weight:1}))}];
 assert.ok(preservePublishedDuty(room,f.context,changed,f.months).error,'changed weights cannot silently overwrite historical work definitions');
 const conflict=structuredClone(f.months),board=conflict[1].data.assignments.find(r=>r.job_id==='board')!,carry=conflict[1].data.assignments.find(r=>r.day===board.day&&r.job_id==='carry')!;
 carry.student_id=board.student_id;assert.ok(preservePublishedDuty(room,f.context,f.plans,conflict).error);
 assert.equal(publishedDutyDays({...f.context,starts_on:'2027-01-06'}).length,0);
});
