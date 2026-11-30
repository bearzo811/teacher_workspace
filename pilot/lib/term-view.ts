import type {Term} from './calendar';
import {historyTerm} from './learning-history';
import {attendanceMonth} from './attendance-history';
export function termView(terms:readonly Term[],requestedTerm:string|undefined,requestedMonth:string|undefined,today:string){
 const selection=historyTerm(terms,requestedTerm),term=selection.term;
 const fallback=term&&(today<term.start_date||today>term.end_date)?term.start_date.slice(0,7):today.slice(0,7);
 const parsed=attendanceMonth(requestedMonth??fallback,today);
 return {term,month:parsed?.month??null,invalid:selection.invalid||!parsed};
}
