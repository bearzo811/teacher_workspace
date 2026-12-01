import {serverClient} from '../../../lib/supabase';
import {dailyBackupHealth} from '../../../lib/daily-backup-health';
import {taipeiTimestamp} from '../../../lib/time';

export async function DailyBackupStatus({classId}:{classId:string}){
 if(process.env.PILOT_DAILY_BACKUP_ENABLED!=='true')return null;
 const client=await serverClient(),result=await client.rpc('get_pilot_class_backup_status',{target_class:classId});
 const health=dailyBackupHealth(result.data,new Date(),!!result.error),rows=health.runs;
 const warning=!['verified','running'].includes(health.state);
 return <section><h2>每日加密備份</h2><p>成功代表檔案已保存、讀回解密並通過隔離還原檢查；保留至少 30 個完整日後自動清除。目前仍不提供線上匯入還原。</p>
 <p role={warning?'alert':'status'}><strong>{health.label}</strong>：{health.detail}</p>
 {!!rows.length&&<ul>{rows.slice(0,5).map(row=><li key={row.day}>{row.day} · {row.status==='success'?'已驗證保存':row.status==='running'?'處理中':'未成功，需檢查'}{row.finished_at?` · ${taipeiTimestamp(row.finished_at)}`:''}</li>)}</ul>}
 </section>;
}
