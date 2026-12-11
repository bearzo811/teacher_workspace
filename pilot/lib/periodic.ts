import {termWeek,validDate,type Term} from './calendar';
import type {CustomTask} from './custom-tasks';
export type PeriodicSchedule={first_week:number;last_week:number;due_weekday:number}|{first_month:string;last_month:string;due_day:number;excluded_months:string[]};
export type PeriodicColumn={period:string;day:string;due:string;label:string};
const date=(d:Date)=>d.toISOString().slice(0,10);
export function defaultPeriodicSchedule(cadence:string,term:Term):PeriodicSchedule{
 return cadence==='monthly'?{first_month:term.start_date.slice(0,7)+'-01',last_month:term.end_date.slice(0,7)+'-01',due_day:31,excluded_months:[]}:{first_week:1,last_week:Math.min(25,termWeek(term.end_date,term)??1),due_weekday:7};
}
export function periodicColumns(cadence:string,schedule:PeriodicSchedule|null|undefined,term:Term):PeriodicColumn[]{
 if(!schedule)return [];
 if(cadence==='weekly'&&'first_week' in schedule){const {first_week:first,last_week:last,due_weekday:due}=schedule;if(!Number.isInteger(first)||!Number.isInteger(last)||first<1||last<first||last>25||!Number.isInteger(due)||due<1||due>7)return [];
 const monday=new Date(term.start_date+'T00:00:00Z');monday.setUTCDate(monday.getUTCDate()-(monday.getUTCDay()+6)%7);
 return Array.from({length:last-first+1},(_,i)=>{const week=first+i,p=new Date(monday);p.setUTCDate(p.getUTCDate()+(week-1)*7);const d=new Date(p);d.setUTCDate(d.getUTCDate()+due-1);const period=date(p);return {period,day:period<term.start_date?term.start_date:period,due:date(d)<term.start_date?term.start_date:date(d),label:'W'+week};});}
 if(cadence==='monthly'&&'first_month' in schedule){const {first_month:first,last_month:last,due_day:due}=schedule;if(!validDate(first)||!validDate(last)||!first.endsWith('-01')||!last.endsWith('-01')||first>last||first<term.start_date.slice(0,7)+'-01'||last>term.end_date.slice(0,7)+'-01'||!Number.isInteger(due)||due<1||due>31||!Array.isArray(schedule.excluded_months))return [];
 const result:PeriodicColumn[]=[];for(let d=new Date(first+'T00:00:00Z');date(d)<=last;d.setUTCMonth(d.getUTCMonth()+1)){const p=date(d);if(schedule.excluded_months.includes(p))continue;const end=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)),deadline=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),Math.min(due,end.getUTCDate())));result.push({period:p,day:p<term.start_date?term.start_date:p,due:date(deadline),label:`${d.getUTCFullYear()}年${d.getUTCMonth()+1}月`});}return result;
 }return [];
}
export function periodicTaskColumns(task:Pick<CustomTask,'cadence'|'periodic_schedule'>,term:Term){return periodicColumns(task.cadence,task.periodic_schedule,term);}
