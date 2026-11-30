import Link from 'next/link';
import {redirect} from 'next/navigation';
import {serverClient} from '../../../../lib/supabase';
import {moduleEnabled} from '../../../../lib/modules';
import {taipeiToday} from '../../../../lib/calendar';
import {settlementHealth,type SettlementRun} from '../../../../lib/settlement-health';
export const dynamic='force-dynamic';
export default async function Health(){
 const client=await serverClient(),{data:{user},error}=await client.auth.getUser();if(error||!user)redirect('/login');
 const classes=await client.from('pilot_classes').select('id,name,enabled_modules'),room=classes.data?.[0];if(!classes.error&&!room)redirect('/workspace');
 const today=taipeiToday(),rewards=moduleEnabled(room?.enabled_modules,'rewards');
 const sources=[{id:'passport',name:'護照逐日逾期扣點',ready:process.env.PILOT_PASSPORT_OVERDUE_ENABLED==='true',module:'passport' as const,settings:'pilot_passport_overdue_settings',runs:'pilot_passport_overdue_runs',href:'/workspace/rewards/passport-overdue'},
 {id:'homework',name:'作業未交一次性扣點',ready:process.env.PILOT_HOMEWORK_OVERDUE_ENABLED==='true',module:'homework' as const,settings:'pilot_homework_overdue_settings',runs:'pilot_homework_overdue_runs',href:'/workspace/rewards/homework-overdue'}].filter(source=>source.ready);
 const results=await Promise.all(sources.map(async source=>{
  const [settings,runs]=room&&rewards?await Promise.all([client.from(source.settings).select('enabled,enabled_on').eq('class_id',room.id).maybeSingle(),client.from(source.runs).select('day,status,entry_count,attempts,error_code').eq('class_id',room.id).order('day',{ascending:false}).limit(30)]):[null,null];
  return {source,error:Boolean(settings?.error||runs?.error),health:settlementHealth({today,modulesEnabled:rewards&&moduleEnabled(room?.enabled_modules,source.module),enabled:settings?.data?.enabled===true,enabledOn:settings?.data?.enabled_on??null,runs:(runs?.data??[]) as SettlementRun[]})};
 }));
 return <main style={{maxWidth:1000,margin:'auto',padding:24,lineHeight:1.8}}><Link href="/workspace">← 工作台</Link><h1>自動扣點結算檢查</h1><p>{room?.name} · 台灣日期 {today}</p><p>只檢查本班昨天的結算紀錄，不會執行扣點、重試或補扣。成功收據不區分人工執行與自然排程，也不能代表資料庫、網站或備份服務全部正常。</p>
 {classes.error?<p role="alert">班級資料無法載入，暫不顯示檢查結果。</p>:<>{!sources.length&&<p>目前尚未提供已上線的扣點結算檢查。</p>}{results.map(({source,error,health})=><section key={source.id} style={{border:'1px solid #cbd5e1',borderRadius:12,padding:20,marginTop:16}}><h2>{source.name}</h2>{error?<p role="alert">資料讀取失敗，暫不顯示成功或未啟用狀態。</p>:<><h3>{health.label}</h3><p>{health.detail}</p>{health.expectedDay&&<p>本次對照日期：{health.expectedDay}</p>}</>}<Link href={source.href}>檢查本班設定與完整收據 →</Link></section>)}<p><Link href="/workspace/rewards">核對帳本／手動調整</Link> · <Link href="/workspace/exports">設定檢查／資料匯出</Link></p></>}
 </main>;
}
