import Link from 'next/link';
import {randomUUID} from 'node:crypto';
import {redirect} from 'next/navigation';
import {serverClient} from '../../../../lib/supabase';
import {Submit} from '../../submit';
import {manageMakeup} from './actions';
import {taipeiToday} from '../../../../lib/calendar';
type Makeup={id:string;version:number;term_id?:string;status:string;source_day:string;student_name:string;helper_name:string;helper_student_id:string;absent_student_id:string;job_name:string;job_id:string;weight:number;scheduled_day:string|null;schedule_current:boolean;note:string};
type Slot={id:string;day:string;job_id:string;job_name:string;student_id:string};
export const dynamic='force-dynamic';
export default async function Makeups({searchParams}:{searchParams:Promise<{error?:string;notice?:string;month?:string}>}){
 if(process.env.PILOT_DUTY_MAKEUPS_ENABLED!=='true')redirect('/workspace/duty');
 const params=await searchParams,client=await serverClient(),{data:{user},error}=await client.auth.getUser();if(error||!user)redirect('/login');
 const rooms=await client.from('pilot_classes').select('id,name').limit(1),room=rooms.data?.[0];if(!rooms.error&&!room)redirect('/workspace');
 const today=taipeiToday(),month=/^\d{4}-(0[1-9]|1[0-2])$/.test(params.month??'')?params.month!:today.slice(0,7);
 const [result,terms]=await Promise.all([room?client.rpc('list_pilot_duty_makeups',{target_class:room.id}):null,room?client.from('pilot_terms').select('id').eq('class_id',room.id).eq('active',true).limit(1):null]);
 const term=terms?.data?.[0],schedule=room&&term?await client.rpc('get_pilot_duty_month',{target_class:room.id,target_term:term.id,target_month:month+'-01'}):null;
 const unavailable=rooms.error||result?.error||terms?.error||schedule?.error,records=(result?.data??[]) as Makeup[],slots=(schedule?.data?.assignments??[]) as Slot[];
 const hidden=(m:Makeup,action:string)=><><input type="hidden" name="class" value={room?.id}/><input type="hidden" name="makeup" value={m.id}/><input type="hidden" name="version" value={m.version}/><input type="hidden" name="request" value={randomUUID()}/><input type="hidden" name="action" value={action}/></>;
 const confirmation=<><p><label>處理原因 <input name="note" required maxLength={200}/></label></p><p><label><input type="checkbox" name="confirm" value="yes" required/>我已核對工作與學生狀況</label></p></>;
 return <main style={{maxWidth:1100,padding:24,margin:'auto',lineHeight:1.7}}><Link href="/workspace/duty">← 值日表</Link><h1>補值日追蹤</h1><p>老師確認代班後，每項工作建立一筆補回紀錄。補值日會把幫忙同學未來的同項工作交給原請假同學，其他安排保留；不另外發幣，也不重複計算工作負擔。</p><p>只安排明天以後的工作。無合適人選、工作衝突或學期已結束時，可記錄原因免除。已安排的工作被另外調整後，須重新核對，不能直接標示完成。</p>
 {params.notice&&<p role="status">補值日處理已儲存。</p>}{params.error&&<p role="alert">{params.error==='changed'?'資料已改變，請重新整理後確認。':'未能儲存；請確認日期、工作衝突、學生出缺席與處理原因。'}</p>}
 <form method="get"><label>尋找補值日月份 <input name="month" type="month" defaultValue={month} required/></label> <button>查看</button></form>
 {unavailable?<p role="alert">補值日資料未能完整載入，暫不提供操作。</p>:<>{!records.length&&<p>目前沒有需補回的工作。</p>}<p>顯示最早待處理紀錄優先，最多 200 筆。</p>{records.map(m=>{const choices=(m.term_id===term?.id?slots:[]).filter(s=>s.day>today&&s.day>m.source_day&&s.student_id===m.helper_student_id&&s.job_id===m.job_id);return <article key={m.id} style={{border:'1px solid #cbd5e1',borderRadius:12,padding:20,marginTop:16}}><h2>{m.student_name} · {m.job_name}</h2><p>{m.source_day} 由 {m.helper_name} 代班 · {({pending:'待安排',scheduled:'已安排',completed:'已確認完成',waived:'已免除',cancelled:'原代班已取消'} as Record<string,string>)[m.status]}</p>{m.scheduled_day&&<p>補值日日期：{m.scheduled_day} · {m.schedule_current?'安排仍有效':'安排已變更，請核對'}</p>}{m.note&&<p>備註：{m.note}</p>}
 {m.status==='pending'&&<form action={manageMakeup}>{hidden(m,'schedule')}<label>接回幫忙同學的工作 <select name="assignment" required defaultValue=""><option value="">選擇日期與工作</option>{choices.map(s=><option key={s.id} value={s.id}>{s.day} · {s.job_name}</option>)}</select></label>{!choices.length&&<p>本月沒有符合的未來工作，可改查其他月份或記錄免除原因。</p>}{confirmation}<fieldset disabled={!choices.length} style={{border:0,padding:0}}><Submit>安排補值日並更新值日表</Submit></fieldset></form>}
 {m.status==='scheduled'&&m.schedule_current&&m.scheduled_day!<=today&&<form action={manageMakeup}>{hidden(m,'complete')}{confirmation}<Submit>確認已實際完成</Submit></form>}
 {['pending','scheduled'].includes(m.status)&&<details><summary>免除這項補值日</summary><p>免除只結束追蹤，不改動已發布值日表；若已安排工作，請另外檢查是否需要改派。</p><form action={manageMakeup}>{hidden(m,'waive')}{confirmation}<Submit>記錄免除原因</Submit></form></details>}
 </article>})}</>}
 </main>;
}
