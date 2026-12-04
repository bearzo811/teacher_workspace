import {schoolDay,validRange,type Term,type DayOverride} from './calendar';
import {planDuty,type DutyJob,type DutyStudent,type DutyHistory,type DutyAssignment} from './duty';
export const dutyFrequencies=[{id:'daily',name:'每天'},{id:'weekly',name:'每週'},{id:'monthly',name:'每月'},{id:'term',name:'整學期不變'}] as const;
export type DutyFrequency=typeof dutyFrequencies[number]['id'];
export function frequencyFromJobs(jobs:readonly DutyJob[]):DutyFrequency{return dutyFrequencies.find(item=>jobs.length>0&&jobs.every(job=>job.group===`值日：${item.name}`))?.id??'daily';}
export function simpleDutyJobs(jobs:readonly DutyJob[],frequency:DutyFrequency):DutyJob[]{return jobs.map(job=>({...job,name:job.name.trim(),group:`值日：${dutyFrequencies.find(item=>item.id===frequency)!.name}`,weight:1,exclusive:false}));}
export function simpleDutyIssues(jobs:readonly DutyJob[],students:number):string[]{
 if(!jobs.length)return ['請新增工作。'];if(jobs.length>30)return ['最多 30 種工作。'];
 if(jobs.some(job=>!job.name.trim()||job.name.trim().length>60))return ['請填工作名稱，最多 60 字。'];
 if(new Set(jobs.map(job=>job.name.trim().toLowerCase())).size!==jobs.length)return ['工作名稱重複，請合併人數或改名。'];
 if(jobs.some(job=>!Number.isInteger(job.slots)||job.slots<1||job.slots>35))return ['每項工作請填 1～35 人。'];
 const slots=jobs.reduce((n,job)=>n+job.slots,0);if(slots>students)return [`工作需要 ${slots} 人，全班只有 ${students} 人。`];
 if(students<1||students>35)return ['目前支援 1～35 位學生。'];return [];
}
function blockKey(day:string,frequency:DutyFrequency){if(frequency==='term')return 'term';if(frequency==='monthly')return day.slice(0,7);if(frequency==='daily')return day;const d=new Date(`${day}T00:00:00Z`);d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return d.toISOString().slice(0,10);}
export function planRotatingDuty(term:Term,overrides:readonly DayOverride[],students:readonly DutyStudent[],input:readonly DutyJob[],frequency:DutyFrequency,history:readonly DutyHistory[]=[]){
 const jobs=simpleDutyJobs(input,frequency),issues=simpleDutyIssues(jobs,students.length),days:string[]=[],assignments:DutyAssignment[]=[];
 if(!validRange(term.start_date,term.end_date))issues.push('學期日期無效。');
 if(issues.length)return {issues,days,assignments};
 for(let t=Date.parse(term.start_date);t<=Date.parse(term.end_date);t+=86400000){const day=new Date(t).toISOString().slice(0,10);if(schoolDay(day,term,overrides))days.push(day);}
 if(!days.length)return {issues:['這段日期沒有上課日。'],days,assignments};
 if(days.length*jobs.reduce((n,job)=>n+job.slots,0)>20000)return {issues:['班表太長，請縮短日期範圍。'],days,assignments};
 const blocks=new Map<string,string[]>();for(const day of days){const key=blockKey(day,frequency);blocks.set(key,[...(blocks.get(key)??[]),day]);}
 const accumulated=history.map(row=>({...row}));
 for(const block of blocks.values()){const single=planDuty({...term,start_date:block[0],end_date:block[0]},overrides,students,jobs,accumulated);if(single.issues.length)return {issues:single.issues,days,assignments:[]};
 for(const row of single.assignments){for(const day of block)assignments.push({...row,day});accumulated.push({student_id:row.student_id,job_id:row.job_id,count:block.length,total_weight:block.length});}}
 return {issues:[],days,assignments};
}
/** Manual changes apply to the whole selected rotation block, never only one day. */
export function rotationIndexes(rows:readonly DutyAssignment[],index:number,frequency:DutyFrequency){const row=rows[index];if(!row)return [];const key=blockKey(row.day,frequency);return rows.flatMap((item,i)=>item.job_id===row.job_id&&item.slot===row.slot&&blockKey(item.day,frequency)===key?[i]:[]);}
