import {validDate} from './calendar';

export type BackupRun={day:string;status:'running'|'success'|'failed';attempts:number;bytes:number|null;error_code:string|null;finished_at:string|null};
type State='verified'|'missing'|'failed'|'running'|'late'|'unknown'|'unavailable';
export type BackupHealth={state:State;label:string;detail:string;expectedDay:string|null;runs:BackupRun[]};
const failures=new Set(['configuration','source','storage','integrity','restore','capacity']);
const dayMs=86400000;

/** Read-only freshness check. A past receipt never certifies today's backup,
 * and a successful receipt cannot prove it came from the natural schedule.
 * 03:05 Taipei allows the 02:00 Hobby invocation its full hour and the
 * function's five-minute maximum runtime before a missing-run warning.
 */
export function dailyBackupHealth(value:unknown,now=new Date(),readError=false):BackupHealth{
 const unavailable=():BackupHealth=>({state:'unavailable',label:'備份狀態無法確認',detail:'資料暫時無法完整讀取，請稍後重試；這不代表備份成功。',expectedDay:null,runs:[]});
 const time=now.getTime();
 if(readError||!Number.isFinite(time)||!Array.isArray(value)||value.length>30)return unavailable();
 const local=new Date(time+8*60*60*1000),today=local.toISOString().slice(0,10),beforeDeadline=local.getUTCHours()*60+local.getUTCMinutes()<185;
 const expected=beforeDeadline?new Date(Date.parse(today)-dayMs).toISOString().slice(0,10):today;
 const runs:BackupRun[]=[],days=new Set<string>();
 for(const item of value){
  if(!item||typeof item!=='object'||Array.isArray(item)||typeof item.day!=='string'||!validDate(item.day)||item.day>today||days.has(item.day)||!['running','success','failed'].includes(item.status)||!Number.isSafeInteger(item.attempts)||item.attempts<1||item.attempts>3)return unavailable();
  const finished=typeof item.finished_at==='string'?Date.parse(item.finished_at):NaN;
  if(item.status==='running'?(item.finished_at!==null||item.bytes!==null||item.error_code!==null):(!Number.isFinite(finished)||finished>time+300000||finished<Date.parse(`${item.day}T00:00:00+08:00`)))return unavailable();
  if(item.status==='success'?(!Number.isSafeInteger(item.bytes)||item.bytes<1||item.bytes>16777216||item.error_code!==null):(item.bytes!==null||item.status==='failed'&&!failures.has(item.error_code)))return unavailable();
  days.add(item.day);
  runs.push({day:item.day,status:item.status,attempts:item.attempts,bytes:item.bytes,error_code:item.error_code,finished_at:item.finished_at});
 }
 runs.sort((a,b)=>b.day.localeCompare(a.day));
 const result=(state:State,label:string,detail:string):BackupHealth=>({state,label,detail,expectedDay:expected,runs});
 const current=runs.find(r=>r.day===today),target=current??runs.find(r=>r.day===expected);
 if(target?.status==='success')return result('verified',target.day===today?'今天備份已驗證':'最近一期備份已驗證',`${target.day} 已保存並通過隔離還原檢查。${target.day===today?'':'今天排程預計於凌晨 2～3 點啟動，凌晨 3:05 後檢查是否完成。'}成功紀錄不區分人工觸發與自然排程。`);
 if(target?.status==='failed')return result('failed','備份未成功',`${target.day} 已嘗試 ${target.attempts} 次，尚未完成驗證保存；請檢查備份工作。`);
 if(target?.status==='running')return result(target.day===today&&beforeDeadline?'running':'late',target.day===today&&beforeDeadline?'備份處理中':'備份仍未完成',`${target.day} 仍在處理，尚不能視為已保存；若持續未變，請檢查備份工作。`);
 if(!runs.length)return result('unknown','尚無備份紀錄','目前沒有可核對的每日備份紀錄，請確認排程已開始運作；不判定為成功。');
 return result('missing',`缺少 ${expected} 的備份`,`${expected} 尚無已驗證保存紀錄，請檢查排程；較早的成功紀錄不代表本期已完成。`);
}
