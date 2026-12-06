import Link from 'next/link';
import {redirect} from 'next/navigation';
import {serverClient} from '../../../../lib/supabase';
import {moduleEnabled} from '../../../../lib/modules';
import {Submit} from '../../submit';
import {configureHomeworkOverdue} from './actions';
export const dynamic='force-dynamic';
export default async function HomeworkOverdue({searchParams}:{searchParams:Promise<{notice?:string;error?:string}>}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED==='true'&&process.env.PILOT_REWARD_RULES_ENABLED==='true')redirect('/workspace/rewards/rules#homework-overdue');
 if(process.env.PILOT_HOMEWORK_OVERDUE_ENABLED!=='true')redirect('/workspace');
 const params=await searchParams,client=await serverClient(),{data:{user},error}=await client.auth.getUser();if(error||!user)redirect('/login');
 const classes=await client.from('pilot_classes').select('id,name,enabled_modules'),room=classes.data?.[0];if(!classes.error&&!room)redirect('/workspace');
 const rewards=moduleEnabled(room?.enabled_modules,'rewards'),homework=moduleEnabled(room?.enabled_modules,'homework');
 const [settings,rules,runs]=room&&rewards?await Promise.all([
  client.from('pilot_homework_overdue_settings').select('enabled,enabled_on').eq('class_id',room.id).maybeSingle(),
  client.from('pilot_reward_rules').select('rules,version').eq('class_id',room.id).maybeSingle(),
  client.from('pilot_homework_overdue_runs').select('day,status,entry_count,attempts,error_code').eq('class_id',room.id).order('day',{ascending:false}).limit(30),
 ]):[null,null,null];
 const unavailable=classes.error||settings?.error||rules?.error||runs?.error;
 return <main style={{maxWidth:1000,margin:'auto',padding:24,lineHeight:1.8}}><Link href="/workspace">← 工作台</Link><h1>作業未交一次性扣點</h1><p>{room?.name}</p>
 {params.notice==='saved'&&<p role="status">本班未交扣點設定已儲存。</p>}{params.error&&<p role="alert">未能儲存，請確認模組、規則與確認勾選。</p>}
 {unavailable?<p role="alert">資料無法完整載入，不提供操作。</p>:!rewards?<p>請先開啟金幣與商店模組。</p>:<><h2>本班開關：{settings?.data?.enabled?'已啟用':'未啟用'}</h2><p>這個開關與作業完成獎勵分開。還需平台排程正常執行，儲存開關不表示已扣款。</p>
 <ul><li>結算台灣時間前一天應繳的作業。每位學生、每份作業最多扣一次，不是每天重複扣。</li><li>以繳交日結束前的最後紀錄判斷；待確認、待訂正與已完成都算已交，不扣未交點數。午夜後才補交仍保留原本未交扣款。</li><li>僅處理啟用學期的上課日與使用中作業、簿本、學生；當天請假免扣，未確認出缺席暫按出席。放假不扣，補課照常。</li><li>關閉作業或獎勵模組會同時關閉此開關，重新開模組後需另行確認。啟用前日期、關閉期間與漏跑的舊日期不補扣；重試不重複，班級結算失敗會整批回滾。截止後才新增或復原的學生／作業／簿本不回算前一天。</li><li>只扣金幣，不扣 XP；金額採結算時已確認規則並留版本。每份作業的下課／商店限制不會改變此扣點規則。</li><li>補交完成獎勵依另一個開關處理；結算後補登請假或更正紀錄，請由老師在帳本反向調整，系統不自動退款。</li></ul>
 <p>目前未交額度：{rules?.data?.rules?.homework_missed_coins??'尚未確認'} 金幣。{settings?.data?.enabled_on&&<>本輪起算日：{settings.data.enabled_on}。</>}</p>
 {!homework&&<p>作業模組未開啟，目前只能關閉扣點。</p>}<p><Link href="/workspace/rewards/rules">檢查規則</Link> · <Link href="/workspace/attendance">核對出缺席</Link></p>
 <form action={configureHomeworkOverdue}><input type="hidden" name="classId" value={room!.id}/><p><label><input type="checkbox" name="enabled" value="yes" defaultChecked={Boolean(settings?.data?.enabled&&homework)} disabled={!homework||!rules?.data}/>啟用本班作業未交一次性扣點</label></p><p><label><input type="checkbox" name="confirm" value="yes" required/>我了解以上規則並確認這次設定。</label></p><Submit>確認儲存設定</Submit></form>
 <h2>最近 30 筆結算紀錄</h2>{!runs?.data?.length?<p>尚無紀錄，不代表排程已正常執行。</p>:<ul>{runs.data.map(run=><li key={run.day}>{run.day}：{run.status==='success'?`成功，扣點 ${run.entry_count} 項`:`失敗（${run.error_code??'未知'}），該次未扣款`}；嘗試 {run.attempts} 次</li>)}</ul>}<Link href="/workspace/rewards">查看帳本與手動調整</Link></>}
 </main>;
}
