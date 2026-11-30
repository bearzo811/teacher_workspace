import {validDate} from './calendar';
export function attendanceMonth(value:string|undefined,today:string){
 const month=value===undefined?today.slice(0,7):value;
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||month<'2000-01'||month>'2100-12')return null;
 const first=`${month}-01`;if(!validDate(first))return null;
 const date=new Date(`${first}T00:00:00Z`);date.setUTCMonth(date.getUTCMonth()+1);date.setUTCDate(0);
 const last=date.toISOString().slice(0,10),days=Array.from({length:date.getUTCDate()},(_,i)=>`${month}-${String(i+1).padStart(2,'0')}`);
 return {month,first,last,days};
}
export function attendanceHistoryLabel(absent:boolean|undefined){return absent===undefined?'未登記':absent?'請假':'出席（已確認）';}
