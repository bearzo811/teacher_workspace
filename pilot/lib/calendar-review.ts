import {validDate} from './calendar';
export function calendarMonthDays(month:string){
 if(!validDate(month+'-01')||month<'2000-01'||month>'2100-12')return [];
 const date=new Date(month+'-01T00:00:00Z'),count=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();
 return Array.from({length:count},(_,i)=>`${month}-${String(i+1).padStart(2,'0')}`);
}
export function shiftCalendarMonth(month:string,step:number){
 if(!validDate(month+'-01'))return null;
 const date=new Date(month+'-01T00:00:00Z');date.setUTCMonth(date.getUTCMonth()+step);const next=date.toISOString().slice(0,7);return next>='2000-01'&&next<='2100-12'?next:null;
}
