import Link from 'next/link';
import {randomUUID} from 'node:crypto';
import {redirect} from 'next/navigation';
import {serverClient} from '../../../lib/supabase';
import {taipeiToday,validDate,type Term} from '../../../lib/calendar';
import {DutyPlanner,type DutyContext} from './planner';
import {DutyPlannerReview} from './review-planner';
import {termView} from '../../../lib/term-view';
import {preservePublishedDuty,publishedDutyDays} from '../../../lib/duty-published';
export const dynamic='force-dynamic';
type Month={days:string[];assignments:{id:string;day:string;student_id:string;student_name:string;job_name:string}[]};
export default async function Duty({searchParams}:{searchParams:Promise<{term?:string;month?:string;from?:string;source?:string;error?:string;notice?:string}>}){
 if(process.env.PILOT_DUTY_PLANNER_ENABLED!=='true')redirect('/workspace');
 const params=await searchParams,client=await serverClient(),{data:{user},error}=await client.auth.getUser();if(error||!user)redirect('/login');
 const rooms=await client.from('pilot_classes').select('id,name,enabled_modules'),room=rooms.data?.[0];if(!rooms.error&&!room)redirect('/workspace');
 const enabled=room?.enabled_modules.includes('duty');
 const terms=room&&enabled?await client.from('pilot_terms').select('*',{count:'exact'}).eq('class_id',room.id).order('start_date',{ascending:false}).order('id').range(0,29):null;
 const list=(terms?.data??[]) as Term[],today=taipeiToday(),selection=termView(list,params.term,params.month,today),term=selection.term;
 const invalid=selection.invalid||!!terms?.error||(terms?.count??0)>30||(params.from!==undefined&&!validDate(params.from))||(params.source!==undefined&&!['auto','published'].includes(params.source));
 const month=selection.month??today.slice(0,7);
 const [latest,calendar]=room&&term&&!invalid?await Promise.all([
  client.from('pilot_duty_plans').select('revision').eq('class_id',room.id).eq('term_id',term.id).order('revision',{ascending:false}).limit(1),
  client.rpc('get_pilot_duty_month',{target_class:room.id,target_term:term.id,target_month:month+'-01'}),
 ]):[null,null];
 const tomorrow=new Date(Date.parse(today)+86400000).toISOString().slice(0,10),revision=latest?.data?.[0]?.revision??0;
 const first=params.from&&validDate(params.from)?params.from:revision?tomorrow>term!.start_date?tomorrow:term!.start_date:term?.start_date;
 const canPlan=!invalid&&!!term?.active&&!!first&&first>=term.start_date&&first<=term.end_date&&(!revision||first>=tomorrow);
 const planning=canPlan&&room?await client.rpc('get_pilot_duty_planning',{target_class:room.id,target_term:term!.id,starts_on:first}):null;
 const source=params.source==='published'?'published':'auto',context=planning?.data as DutyContext|null;
 let preserved:ReturnType<typeof preservePublishedDuty>|null=null;
 if(source==='published'&&context&&room){
  const months=Array.from(new Set(publishedDutyDays(context).map(day=>day.slice(0,7))));
  const plans=await client.from('pilot_duty_plans').select('id,class_id,term_id,revision,effective_from,jobs',{count:'exact'}).eq('class_id',room.id).eq('term_id',context.term.id).order('revision').range(0,99);
  const calendars=plans.error||!plans.count||plans.count>100?[]:await Promise.all(months.map(month=>client.rpc('get_pilot_duty_month',{target_class:room.id,target_term:context.term.id,target_month:month+'-01'})));
  preserved=plans.error||!plans.count||plans.count>100||calendars.some(result=>result.error)?{error:'已發布安排無法完整讀取，暫不提供交換；請重新載入。'}:preservePublishedDuty(room.id,context,plans.data,months.map((month,i)=>({month,data:calendars[i]?.data})));
 }
 const unavailable=invalid||rooms.error||terms?.error||latest?.error||calendar?.error||planning?.error;
 const Planner=process.env.PILOT_WORKSPACE_UI_ENABLED==='true'?DutyPlannerReview:DutyPlanner;
 const data=calendar?.data as Month|null,missing=data?.days.filter(day=>!data.assignments.some(a=>a.day===day))??[];
 return <main style={{maxWidth:1400,margin:'auto',padding:24,lineHeight:1.8}}><Link href="/workspace">← 返回工作台</Link><h1>值日表</h1>{process.env.PILOT_DUTY_MAKEUPS_ENABLED==='true'&&<p><Link href="/workspace/duty/makeups">補值日追蹤 →</Link></p>}<p>{room?.name}</p>{process.env.PILOT_DUTY_SUBSTITUTES_ENABLED==='true'&&<p><Link href="/workspace/duty/covers">自願代班確認與紀錄</Link></p>}
 {params.notice==='published'&&<p role="status">值日表已發布，原先排程與歷史仍保留。</p>}{params.error&&<p role="alert">{params.error==='changed'?'名冊或排程已更新，請重新載入並確認預覽後再發布。':'未能發布，請確認人力、行事曆與排程預覽後重試。'}</p>}
 {!enabled&&!unavailable?<p>請先在工作台開啟「值日工作」模組。</p>:unavailable?<p role="alert">學期／日期無效或值日資料無法完整讀取，暫不提供發布，也不改查其他學期。<Link href="/workspace/duty">重新選擇</Link></p>:!term?<p>請先建立學期。</p>:<><form method="get" style={{display:'flex',gap:12,flexWrap:'wrap',alignItems:'end'}}><input type="hidden" name="source" value={source}/><label>學期 <select name="term" defaultValue={term.id}>{list.map(t=><option key={t.id} value={t.id}>{t.name}{t.active?'（啟用）':''}</option>)}</select></label><label>顯示月份 <input type="month" name="month" defaultValue={month} required/></label><button>查看月份</button></form>
 <h2>{month} 值日工作</h2>{missing.length>0&&<p role="alert">有 {missing.length} 個上課日尚無排程；若最近改了上課日，請檢查並重新預覽未來值日表。</p>}
 <div style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse'}}><thead><tr><th>日期</th><th>工作分配</th></tr></thead><tbody>{data?.days.map(day=><tr key={day}><th style={{padding:12,verticalAlign:'top',whiteSpace:'nowrap'}}>{day}</th><td style={{padding:12,borderBottom:'1px solid #cbd5e1'}}>{data.assignments.some(a=>a.day===day)?Array.from(new Set(data.assignments.filter(a=>a.day===day).map(a=>a.student_id))).map(id=>{const rows=data.assignments.filter(a=>a.day===day&&a.student_id===id);return <div key={id}><strong>{rows[0].student_name}</strong>：{rows.map(a=>a.job_name).join('、')}</div>;}):'尚未排定'}</td></tr>)}</tbody></table></div>{!data?.days.length&&<p>本月在此學期內沒有上課日。</p>}
 {term.active&&<><h2>{process.env.PILOT_WORKSPACE_UI_ENABLED==='true'?'設定工作與建立輪排':'建立新版輪排'}</h2><p>首次發布可涵蓋整個學期；之後的新排程只能從明天或更晚套用，今天及過去的工作不會被重寫。</p><form method="get"><input type="hidden" name="term" value={term.id}/><input type="hidden" name="month" value={month}/><label>開始套用日期 <input name="from" type="date" min={revision?(tomorrow>term.start_date?tomorrow:term.start_date):term.start_date} max={term.end_date} defaultValue={first} required/></label> <label>預覽來源 <select name="source" defaultValue={source}><option value="auto">自動重新輪排</option><option value="published" disabled={!revision}>沿用已發布安排（手動調整）</option></select></label> <button>準備輪排預覽</button></form><p>切換來源或日期會重設尚未發布的調整；沿用模式不會自動補入缺少的排程。</p>{preserved?.error?<p role="alert">{preserved.error}</p>:context?<Planner key={`${term.id}:${context.revision}:${first}:${source}`} classroom={room!.id} context={context} request={randomUUID()} initialSchedule={preserved?.assignments}/>:<p>此日期無法建立新排程，請調整套用日期。</p>}</>}
 </>}
 </main>;
}
