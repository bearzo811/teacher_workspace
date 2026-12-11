import {loadDailyLifeData} from '../../../lib/life-task-overview.server';import {lifeTaskProgress} from '../../../lib/life-task-overview';import type {CustomTask} from '../../../lib/custom-tasks';
import {homeworkDay} from '../../../lib/homework-day.server';
import {randomUUID} from 'node:crypto';
import {workspaceContext} from '../../../lib/workspace-context';
import {moduleEnabled} from '../../../lib/modules';
import {taipeiToday,validDate,schoolDay,termWeek,type Term} from '../../../lib/calendar';
import {queuePage,normalizeQueue,type QueueRaw,type QueueKind} from '../../../lib/workspace-queue';
import {homeworkProgress,dayProgress,type WorkspaceSummary} from '../../../lib/workspace-summary';
export async function workspaceData(params:Record<string,string|undefined>){
 const {client,classroom,classError}=await workspaceContext();
 const today=taipeiToday(),day=params.day&&validDate(params.day)?params.day:today;
 if(!classroom)return {classroom,coreError:!!classError,groups:[],summary:null,day};
 const has=(id:Parameters<typeof moduleEnabled>[1])=>moduleEnabled(classroom.enabled_modules,id);
 const homework=has('homework')&&process.env.PILOT_HOMEWORK_CHECKS_ENABLED==='true',routines=has('routines')&&process.env.PILOT_ROUTINES_ENABLED==='true';
 const unified=routines&&has('life_tasks')&&process.env.PILOT_CUSTOM_TASKS_ENABLED==='true';
 const enabled={homework,cover:false,reward:has('backpack')&&process.env.PILOT_BACKPACK_ENABLED==='true'};
 const pages:Record<QueueKind,number>={homework:queuePage(params.homeworkPage),cover:queuePage(params.coverPage),reward:queuePage(params.rewardPage)};
 const attendanceEnabled=process.env.PILOT_ATTENDANCE_ENABLED==='true',calendarEnabled=process.env.PILOT_CALENDAR_ENABLED==='true';
 const [queue,students,termResult,attendance,assignments,events,shop]=await Promise.all([
  Object.values(enabled).some(Boolean)?client.rpc('get_pilot_workspace_queue',{target_class:classroom.id,homework_page:pages.homework,cover_page:pages.cover,reward_page:pages.reward}):null,
  client.from('pilot_students').select('id,name,seat').eq('class_id',classroom.id).is('deleted_at',null).order('seat'),
  client.from('pilot_terms').select('*').eq('class_id',classroom.id).eq('active',true).maybeSingle(),
  attendanceEnabled||routines?client.from('pilot_attendance').select('student_id,absent').eq('class_id',classroom.id).eq('day',day):null,
  homework?homeworkDay(client,classroom.id,day):null,
  calendarEnabled?client.from('pilot_calendar_events').select('id,title',{count:'exact'}).eq('class_id',classroom.id).eq('day',day).eq('archived',false).order('id').limit(5):null,
  has('shop')&&process.env.PILOT_PURCHASE_ENGINE_ENABLED==='true'?client.from('pilot_shop_settings').select('is_open').eq('class_id',classroom.id).maybeSingle():null,
 ]);
 const roster=students.data??[],term=termResult.data as Term|null;
 const [overrides,checks,returnDay,returnChecks,contact]=await Promise.all([
  term?client.from('pilot_day_overrides').select('day,is_school_day,note').eq('term_id',term.id).eq('day',day):null,
  routines&&term?client.from('pilot_routine_checks').select('student_id,task_key,completed').eq('class_id',classroom.id).eq('term_id',term.id).eq('day',day):null,
  routines&&process.env.PILOT_RETURN_DAYS_ENABLED==='true'?client.from('pilot_return_days').select('label,enabled').eq('class_id',classroom.id).eq('day',day).maybeSingle():null,
  routines&&!unified&&process.env.PILOT_RETURN_DAYS_ENABLED==='true'?client.from('pilot_return_checks').select('student_id,task_key,completed').eq('class_id',classroom.id).eq('day',day):null,
  routines&&!unified&&term&&has('homework')?client.from('pilot_contact_days').select('day').eq('class_id',classroom.id).eq('term_id',term.id).eq('day',day).maybeSingle():null,
 ]);
 const basicContact=routines&&!unified&&process.env.PILOT_PROGRESSIVE_MODULES_ENABLED==='true'?await client.from('pilot_contact_entries').select('content').eq('class_id',classroom.id).eq('day',day).maybeSingle():null;
 const isSchool=term&&schoolDay(day,term,overrides?.data??[]),isReturn=!!returnDay?.data?.enabled&&!isSchool;
 const workChecks:{assignment_id:string;student_id:string;status:string}[]=[];let checkError=false;
 const ids=(assignments?.data??[]).map(a=>a.id);
 if(homework&&(assignments?.count??0)<=1000&&roster.length){
  for(let offset=0;offset<ids.length;offset+=250){const batches=await Promise.all(Array.from({length:Math.ceil(Math.min(250,ids.length-offset)/25)},(_,i)=>client.from('pilot_homework_checks').select('assignment_id,student_id,status').eq('class_id',classroom.id).in('assignment_id',ids.slice(offset+i*25,offset+i*25+25)).in('student_id',roster.map(s=>s.id))));if(batches.some(b=>b.error)){checkError=true;break;}workChecks.push(...batches.flatMap(b=>b.data??[]));}
 }
 const progress:WorkspaceSummary['progress']=[];
 if(routines&&!unified){if(basicContact?.error||termResult.error||attendance?.error||overrides?.error||checks?.error||returnDay?.error||returnChecks?.error||contact?.error)progress.push({label:'生活任務',completed:0,total:0,available:false,note:'任務或上課日資料無法完整載入。'});else if(!isSchool&&!isReturn)progress.push({label:'生活任務',completed:0,total:0,available:false,note:'這一天沒有上課或返校日任務。'});else progress.push(...dayProgress(roster,(isReturn?returnChecks:checks)?.data??[],attendance?.data??[],isReturn,!!(contact?.data||basicContact?.data?.content)));}
 if(unified&&term){const tasks=await client.from('pilot_custom_tasks').select('*').eq('class_id',classroom.id).eq('term_id',term.id).eq('kind','routine').order('name').limit(501);if(tasks.error||(tasks.data?.length??0)>500){progress.splice(0,progress.length,{label:'生活任務',completed:0,total:0,available:false,note:'任務設定未完整載入。'});}else{const data=await loadDailyLifeData(classroom.id,term,tasks.data as CustomTask[],day);progress.splice(0,progress.length,...(data.error?[{label:'生活任務',completed:0,total:0,available:false,note:'當日任務未完整載入。'}]:data.tasks.length?lifeTaskProgress(data.tasks,data.checks,roster,data.absences,day,data.contactReady):[{label:'生活任務',completed:0,total:0,available:false,note:data.school||data.returnDay?'這一天沒有安排生活任務。':'這一天沒有上課或返校日任務。'}]));}}
 if(unified&&!term)progress.push({label:'生活任務',completed:0,total:0,available:false,note:'請先建立並啟用學期。'});
 if(homework){progress.push(assignments?.error||checkError||(assignments?.count??0)>1000?{label:'今日作業已交',completed:0,total:0,available:false,note:'作業資料未能完整讀取，暫不顯示統計。'}:homeworkProgress(roster,assignments?.data??[],workChecks,day));}
 const absent=new Set((attendance?.data??[]).filter(a=>a.absent).map(a=>a.student_id)),known=new Set((attendance?.data??[]).map(a=>a.student_id));
 const summary:WorkspaceSummary={day,week:term?termWeek(day,term):null,termName:termResult.error?'學期讀取失敗，請重新整理':term?.name??null,attendanceEnabled,attendance:attendance?.error||students.error?null:{total:roster.length,present:roster.filter(s=>!absent.has(s.id)).length,absent:roster.filter(s=>absent.has(s.id)).length,unknown:roster.filter(s=>!known.has(s.id)).length},progress,events:events?.data??[],eventsError:!!events?.error,eventsTotal:events?.count??0,shop:shop?(shop.data?.is_open??false):null,shopError:!!shop?.error,routineHref:`/workspace/routines?day=${day}`,homeworkEnabled:homework,routinesEnabled:routines,calendarEnabled,settingsNeeded:!term||roster.length===0};
 const groups=normalizeQueue(queue?.error?null:(queue?.data??null) as QueueRaw|null,pages,enabled,has('rewards'),process.env.PILOT_PURCHASE_FULFILLMENT_ENABLED==='true',randomUUID);
 return {classroom,coreError:!!classError||!!students.error,groups,summary,day};
}
