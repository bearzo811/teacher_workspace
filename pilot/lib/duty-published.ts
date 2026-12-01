import {schoolDay,validDate,validRange,type Term,type DayOverride} from './calendar';
import {parseDutyJobs,dutyJobIssues,type DutyJob,type DutyStudent,type DutyAssignment} from './duty';
export type PublishedDutyContext={term:Term;revision:number;starts_on:string;jobs:DutyJob[];students:DutyStudent[];overrides:DayOverride[]};
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export function publishedDutyDays(context:PublishedDutyContext){
 const {term,starts_on}=context;
 if(!validRange(term.start_date,term.end_date)||!validDate(starts_on)||starts_on<term.start_date||starts_on>term.end_date)return [];
 const days:string[]=[];
 for(let time=Date.parse(starts_on);time<=Date.parse(term.end_date);time+=86400000){const day=new Date(time).toISOString().slice(0,10);if(schoolDay(day,term,context.overrides))days.push(day);}
 return days;
}
const jobSignature=(jobs:readonly DutyJob[])=>JSON.stringify([...jobs].sort((a,b)=>a.id.localeCompare(b.id)));
/** Copy only the currently effective assignments, never regenerate people.
 * Fail closed on partial month responses, changed staffing/calendar or mixed
 * future job definitions. Published rows remain immutable; saving uses the
 * existing version-checked publication transaction.
 */
export function preservePublishedDuty(classId:string,context:PublishedDutyContext,plans:unknown,months:readonly {month:string;data:unknown}[]):{days:string[];assignments:DutyAssignment[];error?:never}|{error:string;days?:never;assignments?:never}{
 const fail=(error:string)=>({error});
 const days=publishedDutyDays(context),jobs=parseDutyJobs(context.jobs);
 if(!uuid.test(classId)||!days.length||!jobs||dutyJobIssues(jobs,context.students.length).length||!Number.isInteger(context.revision)||context.revision<1||!Array.isArray(plans)||!plans.length||plans.length>100)return fail('沒有可完整沿用的已發布安排，請改用自動重新輪排。');
 const students=new Set(context.students.map(s=>s.id));
 if(students.size!==context.students.length||[...students].some(id=>!uuid.test(id)))return fail('名冊無法核對，請重新載入。');
 const revisions=new Set<number>(),planIds=new Set<string>();
 for(const p of plans){
  if(!p||typeof p!=='object'||!uuid.test(p.id)||planIds.has(p.id)||p.class_id!==classId||p.term_id!==context.term.id||!Number.isInteger(p.revision)||p.revision<1||p.revision>100||revisions.has(p.revision)||!validDate(p.effective_from))return fail('排程來源無法完整核對，請重新載入。');
  revisions.add(p.revision);planIds.add(p.id);
 }
 if(Math.max(...revisions)!==context.revision)return fail('排程版本已更新，請重新載入再交換。');
 for(const day of days){
  const p=[...plans].filter(p=>p.effective_from<=day).sort((a,b)=>b.revision-a.revision)[0],specs=p&&parseDutyJobs(p.jobs);
  if(!specs||jobSignature(specs)!==jobSignature(jobs))return fail('未來日期沒有一致的工作設定可沿用，請縮小調整日期範圍，或改用自動重新輪排。');
 }
 const expectedMonths=new Set(days.map(day=>day.slice(0,7))),seenMonths=new Set<string>(),seenRows=new Set<string>(),daySet=new Set(days),byJob=new Map(jobs.map(j=>[j.id,j])),assignments:DutyAssignment[]=[];
 const occupied=new Map<string,{groups:Set<string>;exclusive:boolean}>();
 const expectedRows=days.length*jobs.reduce((n,j)=>n+j.slots,0);
 if(expectedRows>20000||months.length!==expectedMonths.size)return fail('上課日或月份資料不完整，暫不沿用安排。');
 for(const {month,data} of months){
  if(!expectedMonths.has(month)||seenMonths.has(month)||!data||typeof data!=='object'||Array.isArray(data))return fail('月份來源無法核對，請重新載入。');
  seenMonths.add(month);
  const value=data as {term?:{id?:string;class_id?:string};days?:unknown;assignments?:unknown};
  if(value.term?.id!==context.term.id||value.term?.class_id!==classId||!Array.isArray(value.days)||!Array.isArray(value.assignments)||value.assignments.length>20000)return fail('月份來源無法核對，請重新載入。');
  const monthDays=new Set<string>();
  for(const day of value.days){if(typeof day!=='string'||!validDate(day)||!day.startsWith(month+'-')||monthDays.has(day)||!schoolDay(day,context.term,context.overrides))return fail('上課日已更新，請重新準備預覽。');monthDays.add(day);}
  if(days.filter(day=>day.startsWith(month+'-')).some(day=>!monthDays.has(day))||[...monthDays].some(day=>day>=context.starts_on&&!daySet.has(day)))return fail('上課日資料不完整，暫不沿用安排。');
  for(const row of value.assignments){
   if(!row||typeof row!=='object'||typeof row.day!=='string'||!monthDays.has(row.day))return fail('工作日期無法核對，請重新載入。');
   if(row.day<context.starts_on)continue;
   const job=byJob.get(row.job_id),key=`${row.day}:${row.job_id}:${row.slot}`;
   if(!job||row.job_name!==job.name||row.group!==job.group||!Number.isInteger(row.slot)||row.slot<1||row.slot>job.slots||seenRows.has(key))return fail('工作名額已變動或資料不完整，請重新準備預覽。');
   if(!students.has(row.student_id))return fail('已發布安排包含不在目前名冊的學生，請改用自動重新輪排。');
   const person=`${row.day}:${row.student_id}`,state=occupied.get(person)??{groups:new Set<string>(),exclusive:false};
   if(state.groups.has(job.group)||(state.groups.size>0&&(state.exclusive||job.exclusive)))return fail('已發布安排有兼任衝突，暫不沿用。');
   state.groups.add(job.group);state.exclusive ||=job.exclusive;occupied.set(person,state);seenRows.add(key);
   assignments.push({day:row.day,job_id:row.job_id,slot:row.slot,student_id:row.student_id});
  }
 }
 if(assignments.length!==expectedRows)return fail('部分日期尚未排滿，請改用自動重新輪排；不會自動補入其他學生。');
 assignments.sort((a,b)=>a.day.localeCompare(b.day)||a.job_id.localeCompare(b.job_id)||a.slot-b.slot);
 return {days,assignments};
}
