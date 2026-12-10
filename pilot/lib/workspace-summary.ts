import {homeworkDueOn,type ArrangedAssignment} from './homework-exceptions';
import {isHandedIn,validHomeworkStatus} from './homework';
import {routineProgress,type RoutineStudent,type RoutineCheck} from './routines';
import {routineTasks} from './routines';
import {returnTasks} from './return-days';
export type ProgressItem={label:string;completed:number;total:number;available:boolean;note?:string};
export type WorkspaceSummary={day:string;week:number|null;termName:string|null;attendanceEnabled:boolean;attendance:null|{total:number;present:number;absent:number;unknown:number};progress:ProgressItem[];events:{id:string;title:string}[];eventsError:boolean;eventsTotal:number;shop:null|boolean;shopError:boolean;routineHref:string;homeworkEnabled:boolean;routinesEnabled:boolean;calendarEnabled:boolean;settingsNeeded:boolean};
export function homeworkProgress(students:RoutineStudent[],assignments:({id:string}&Partial<ArrangedAssignment>)[],checks:{assignment_id:string;student_id:string;status:string}[],day?:string):ProgressItem{
 const rows=new Map(checks.map(r=>[`${r.assignment_id}:${r.student_id}`,r.status]));
 const due=(a:typeof assignments[number],s:string)=>!day||!a.due_day||homeworkDueOn(a as ArrangedAssignment,s,day);
 const eligible=students.filter(s=>assignments.some(a=>due(a,s.id)));
 const handed=eligible.filter(s=>assignments.filter(a=>due(a,s.id)).every(a=>{const value=rows.get(`${a.id}:${s.id}`)??'missing';return validHomeworkStatus(value)&&isHandedIn(value);}));
 return {label:'今日作業已交',completed:assignments.length?handed.length:0,total:eligible.length,available:true,note:eligible.length?undefined:'這一天沒有應繳作業。'};
}
export function dayProgress(students:RoutineStudent[],checks:RoutineCheck[],attendance:{student_id:string;absent:boolean}[],isReturn:boolean,contactReady:boolean):ProgressItem[]{
 return (isReturn?returnTasks:routineTasks).map(task=>{
  const result=routineProgress(students,checks,attendance,task.id);
  return {label:task.name,completed:result.completed,total:result.total,available:task.id!=='contact_book_copied'||contactReady,note:task.id==='contact_book_copied'&&!contactReady?'這一天未建立聯絡簿，暫不列未完成。':undefined};
 });
}
