import {resolveIsHoliday} from '../types/calendar';
/** Calendar dates only; never use the host timezone to advance a school day. */
export function findNextTermSchoolDay(date:string,term:{startsOn:string;endsOn:string},overrides:Record<string,boolean>):string|null{
 const cursor=new Date(`${date}T12:00:00Z`);
 for(let step=0;step<370;step++){
  cursor.setUTCDate(cursor.getUTCDate()+1);
  const candidate=cursor.toISOString().slice(0,10);
  if(candidate>term.endsOn)return null;
  if(candidate>=term.startsOn&&!resolveIsHoliday(candidate,overrides))return candidate;
 }
 return null;
}
