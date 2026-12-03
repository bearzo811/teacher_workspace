import Link from 'next/link';
import {randomUUID} from 'node:crypto';
import {redirect} from 'next/navigation';
import {serverClient} from '../../../lib/supabase';
import {taipeiToday,validDate,type Term} from '../../../lib/calendar';
import type {DutyContext} from './planner';
import LegacyDuty from './legacy';
import {PublishedDutyReview,type PublishedDutyMonth} from './published-review';
import styles from './review.module.css';
import {DutyPlannerReview} from './review-planner';
import {termView} from '../../../lib/term-view';
import {preservePublishedDuty,publishedDutyDays} from '../../../lib/duty-published';
export const dynamic='force-dynamic';
export default async function Duty({searchParams}:{searchParams:Promise<{term?:string;month?:string;from?:string;source?:string;error?:string;notice?:string;mode?:string}>}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return LegacyDuty({searchParams});
 if(process.env.PILOT_DUTY_PLANNER_ENABLED!=='true')redirect('/workspace');
 const params=await searchParams,client=await serverClient(),{data:{user},error}=await client.auth.getUser();if(error||!user)redirect('/login');
 const rooms=await client.from('pilot_classes').select('id,name,enabled_modules'),room=rooms.data?.[0];if(!rooms.error&&!room)redirect('/workspace');
 const enabled=room?.enabled_modules.includes('duty');
 const terms=room&&enabled?await client.from('pilot_terms').select('*',{count:'exact'}).eq('class_id',room.id).order('start_date',{ascending:false}).order('id').range(0,29):null;
 const list=(terms?.data??[]) as Term[],today=taipeiToday(),selection=termView(list,params.term,params.month,today),term=selection.term;
 const invalid=(params.mode!==undefined&&!['settings','view'].includes(params.mode))||selection.invalid||!!terms?.error||(terms?.count??0)>30||(params.from!==undefined&&!validDate(params.from))||(params.source!==undefined&&!['auto','published'].includes(params.source));
 const month=selection.month??today.slice(0,7);
 const [latest,calendar]=room&&term&&!invalid?await Promise.all([
  client.from('pilot_duty_plans').select('revision').eq('class_id',room.id).eq('term_id',term.id).order('revision',{ascending:false}).limit(1),
  client.rpc('get_pilot_duty_month',{target_class:room.id,target_term:term.id,target_month:month+'-01'}),
 ]):[null,null];
 const tomorrow=new Date(Date.parse(today)+86400000).toISOString().slice(0,10),revision=latest?.data?.[0]?.revision??0;
 const first=params.from&&validDate(params.from)?params.from:revision?tomorrow>term!.start_date?tomorrow:term!.start_date:term?.start_date;
 const canPlan=!invalid&&!!term?.active&&!!first&&first>=term.start_date&&first<=term.end_date&&(!revision||first>=tomorrow);
 const editing=params.notice!=='published'&&(params.mode==='settings'||!!params.error||!revision);
 const planning=editing&&canPlan&&room?await client.rpc('get_pilot_duty_planning',{target_class:room.id,target_term:term!.id,starts_on:first}):null;
 const source=params.source==='published'?'published':'auto',context=planning?.data as DutyContext|null;
 let preserved:ReturnType<typeof preservePublishedDuty>|null=null;
 if(source==='published'&&context&&room){
  const months=Array.from(new Set(publishedDutyDays(context).map(day=>day.slice(0,7))));
  const plans=await client.from('pilot_duty_plans').select('id,class_id,term_id,revision,effective_from,jobs',{count:'exact'}).eq('class_id',room.id).eq('term_id',context.term.id).order('revision').range(0,99);
  const calendars=plans.error||!plans.count||plans.count>100?[]:await Promise.all(months.map(month=>client.rpc('get_pilot_duty_month',{target_class:room.id,target_term:context.term.id,target_month:month+'-01'})));
  preserved=plans.error||!plans.count||plans.count>100||calendars.some(result=>result.error)?{error:'已發布安排無法完整讀取，暫不提供交換；請重新載入。'}:preservePublishedDuty(room.id,context,plans.data,months.map((month,i)=>({month,data:calendars[i]?.data})));
 }
 const unavailable=invalid||rooms.error||terms?.error||latest?.error||calendar?.error||planning?.error;
 const data=calendar?.data as PublishedDutyMonth|null,missing=data?.days.filter(day=>!data.assignments.some(a=>a.day===day))??[];
 return <main className={styles.page}><h1>值日表</h1><nav className={styles.reviewToolbar} aria-label="值日管理">{process.env.PILOT_DUTY_SUBSTITUTES_ENABLED==='true'&&<Link href="/workspace/duty/covers">代班確認</Link>}{process.env.PILOT_DUTY_MAKEUPS_ENABLED==='true'&&<Link href="/workspace/duty/makeups">補值日</Link>}</nav>
 {params.notice==='published'&&<p role="status">值日表已發布，原先版本與歷史仍保留。</p>}{params.error&&<p role="alert" className={styles.error}>{params.error==='changed'?'名冊或排程已更新，請重新載入並確認預覽後再發布。':'未能發布，請確認人力、行事曆與排程預覽後重試。'}</p>}
 {!enabled&&!unavailable?<p>請先在工作台開啟「值日工作」模組。</p>:unavailable?<p role="alert">學期／日期無效或資料無法完整讀取，暫不提供操作。<Link href="/workspace/duty">重新選擇</Link></p>:!term?<p>請先建立學期。</p>:<><form method="get" className={styles.reviewToolbar}><label>學期 <select name="term" defaultValue={term.id}>{list.map(t=><option key={t.id} value={t.id}>{t.name}{t.active?'（啟用）':''}</option>)}</select></label><label>月份 <input type="month" name="month" defaultValue={month} required/></label><button>查看班表</button></form>
 {editing&&term.active?<><p className={styles.description}>先設定班級工作，再檢查輪排、確認發布。未發布修改不會影響現有班表。</p><details className={styles.help}><summary>套用日期與輪排來源</summary><form method="get" className={styles.reviewToolbar}><input type="hidden" name="mode" value="settings"/><input type="hidden" name="term" value={term.id}/><input type="hidden" name="month" value={month}/><label>套用日期 <input name="from" type="date" min={revision?(tomorrow>term.start_date?tomorrow:term.start_date):term.start_date} max={term.end_date} defaultValue={first} required/></label><label>來源 <select name="source" defaultValue={source}><option value="auto">重新輪排</option><option value="published" disabled={!revision}>沿用已發布安排再調整</option></select></label><button>重新載入預覽</button></form><p>切換會清除未發布修改。首次可從學期開始日套用，之後只能從明天起調整。</p></details>{preserved?.error?<p role="alert">{preserved.error}</p>:context?<DutyPlannerReview key={`${term.id}:${context.revision}:${first}:${source}`} classroom={room!.id} context={context} request={randomUUID()} initialSchedule={preserved?.assignments}/>:<p>此日期無法建立新排程，請調整套用日期。</p>}</>:<><div className={styles.reviewToolbar}><h2>{month} 班表</h2>{term.active&&<Link href={`/workspace/duty?mode=settings&term=${term.id}&month=${month}`}>調整工作與輪排</Link>}</div>{missing.length>0&&<p role="alert" className={styles.error}>有 {missing.length} 個上課日尚無排程，請檢查未來輪排。</p>}{data&&<PublishedDutyReview key={`${term.id}:${month}`} data={data} today={today}/>}</>}
 </>}
 </main>;
}
