import {validDate,type Term} from './calendar';
import {readingStatuses} from './reading';
import {homeworkStatuses} from './homework';
export const historyPageSize=25;
export function historyPage(value:string|undefined){if(value===undefined)return 1;if(!/^[1-9]\d{0,4}$/.test(value))return null;const page=Number(value);return page<=10000?page:null;}
export function historyTerm(terms:readonly Term[],requested:string|undefined){
 if(requested!==undefined){const term=terms.find(t=>t.id===requested);return {term:term??null,invalid:!term};}
 return {term:terms.find(t=>t.active)??terms[0]??null,invalid:false};
}
export function passportHistoryLabel(completed:boolean|undefined){return completed===undefined?'未登記':completed?'已完成':'未開始';}
export function readingHistoryLabel(status:string|undefined){return status===undefined?'未登記':readingStatuses.find(s=>s.id===status)?.name??'紀錄需檢查';}
export function homeworkHistoryLabel(status:string|undefined){return status===undefined?'未登記':homeworkStatuses.find(s=>s.id===status)?.name??'紀錄需檢查';}
export function historyDay(term:Term,value:string|undefined){const day=value===undefined?term.start_date:value;return validDate(day)&&day>=term.start_date&&day<=term.end_date?day:null;}
export type HistoryStudent={id:string;seat:number;name:string;deleted_at:string|null};
export type HistoryPlan={id:string;name:string;first_week:number;last_week:number;archived:boolean};
export type PassportHistory={passport_id:string;student_id:string;week:number;completed:boolean};
export type ReadingHistory={student_id:string;kind:string;month:string;status:string};
