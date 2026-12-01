import {serverClient} from '../../../lib/supabase';
import {validDate} from '../../../lib/calendar';
import {taipeiTimestamp} from '../../../lib/time';

export async function DailyBackupStatus({classId}:{classId:string}){
 if(process.env.PILOT_DAILY_BACKUP_ENABLED!=='true')return null;
 const client=await serverClient(),result=await client.rpc('get_pilot_class_backup_status',{target_class:classId});
 const rows=result.data as {day:string;status:string;finished_at:string|null}[]|null;
 const valid=!result.error&&Array.isArray(rows)&&rows.length<=30&&rows.every(r=>r&&validDate(r.day)&&['running','success','failed'].includes(r.status)&&(r.finished_at===null||typeof r.finished_at==='string'&&Number.isFinite(Date.parse(r.finished_at))));
 return <section><h2>每日加密備份</h2><p>成功代表檔案已保存、讀回解密並通過隔離還原檢查；保留至少 30 個完整日後自動清除。目前仍不提供線上匯入還原。</p>
 {!valid?<p role="alert">備份狀態暫時無法讀取，請稍後重試；這不代表備份成功。</p>:!rows.length?<p>尚無每日備份紀錄。</p>:<ul>{rows.slice(0,5).map(row=><li key={row.day}>{row.day} · {row.status==='success'?'已驗證保存':row.status==='running'?'處理中':'未成功，需檢查'}{row.finished_at?` · ${taipeiTimestamp(row.finished_at)}`:''}</li>)}</ul>}
 </section>;
}
