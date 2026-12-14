import Link from 'next/link';
import {redirect} from 'next/navigation';
import {serverClient} from '../../../../lib/supabase';
import {moduleEnabled} from '../../../../lib/modules';
import {taipeiToday} from '../../../../lib/calendar';
import {settlementHealth,type SettlementRun} from '../../../../lib/settlement-health';
import {AuditPanel} from './audit-panel';
import {parseSettlementAudits} from '../../../../lib/settlement-audit';
import styles from './health.module.css';
export const dynamic='force-dynamic';
export default async function Health(){
 const client=await serverClient(),{data:{user},error}=await client.auth.getUser();if(error||!user)redirect('/login');
 const classes=await client.from('pilot_classes').select('id,name,enabled_modules'),room=classes.data?.[0];if(!classes.error&&!room)redirect('/workspace');
 const today=taipeiToday(),rewards=moduleEnabled(room?.enabled_modules,'rewards');
 const sources=[{id:'passport',name:'護照逐日逾期扣點',ready:process.env.PILOT_PASSPORT_OVERDUE_ENABLED==='true',module:'passport' as const,settings:'pilot_passport_overdue_settings',runs:'pilot_passport_overdue_runs',href:'/workspace/rewards/passport-overdue'},
 {id:'homework',name:'作業未交一次性扣點',ready:process.env.PILOT_HOMEWORK_OVERDUE_ENABLED==='true',module:'homework' as const,settings:'pilot_homework_overdue_settings',runs:'pilot_homework_overdue_runs',href:'/workspace/rewards/homework-overdue'}].filter(source=>source.ready);
 const results=await Promise.all(sources.map(async source=>{
  const [settings,runs]=room&&rewards?await Promise.all([client.from(source.settings).select('enabled,enabled_on').eq('class_id',room.id).maybeSingle(),client.from(source.runs).select('day,status,entry_count,attempts,error_code').eq('class_id',room.id).order('day',{ascending:false}).limit(30)]):[null,null];
  return {source,enabledOn:settings?.data?.enabled===true?settings.data.enabled_on:null,error:Boolean(settings?.error||runs?.error),health:settlementHealth({today,modulesEnabled:rewards&&moduleEnabled(room?.enabled_modules,source.module),enabled:settings?.data?.enabled===true,enabledOn:settings?.data?.enabled_on??null,runs:(runs?.data??[]) as SettlementRun[]})};
 }));
 const auditResult=room?await client.rpc('list_pilot_settlement_audits',{target_class:room.id}):null;
 const auditRows=parseSettlementAudits(auditResult?.data),enabledDays=results.filter(r=>!['disabled','module-off','invalid'].includes(r.health.state)).map(r=>r.enabledOn).filter((day):day is string=>!!day).sort();
 return <main className={styles.page}><header className={styles.header}><div><h1>扣點與核帳</h1><p className={styles.muted}>{room?.name} · 台灣日期 {today}</p></div><div className={styles.actions}><a href="/workspace/rewards/health">重新整理</a><Link href="/workspace/rewards/rules">獎勵設定</Link></div></header>
 {classes.error?<p role="alert">班級資料無法載入，暫不顯示檢查結果。</p>:<><AuditPanel rows={auditRows??[]} error={!!auditResult?.error||auditRows===null||results.some(r=>r.error)} now={new Date()} enabledOn={enabledDays[0]??null}/>
 <h2>扣點結算</h2>{!sources.length&&<p>目前尚未開放自動扣點。</p>}{results.map(({source,error,health})=><section key={source.id} className={styles.section}><h3>{source.name}</h3>{error?<p role="alert">結算紀錄讀取失敗，請重新整理。</p>:<><p><strong>{health.label}</strong></p><p className={styles.muted}>{health.detail}</p>{health.expectedDay&&<p className={styles.muted}>對照日期：{health.expectedDay}</p>}</>}<Link href={source.href}>查看設定與收據 →</Link></section>)}<p><Link href="/workspace/rewards">查看金幣帳本</Link></p></>}
 </main>;
}
