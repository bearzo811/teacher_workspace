import Link from "next/link";
import {redirect} from "next/navigation";
import {serverClient} from "../../../lib/supabase";
import {moduleEnabled} from "../../../lib/modules";
import {taipeiToday,termWeek,type Term} from "../../../lib/calendar";
import {Submit} from "../submit";
import {createPassport,archivePassport,deleteEmptyPassport} from "./actions";
import LegacyPassports from './legacy';
import {PassportReview} from './review';
import styles from '../reading/review.module.css';
export const dynamic="force-dynamic";
export default async function Passports({searchParams,item,embedded=false}:{searchParams:Promise<{notice?:string;error?:string}>;item?:string;embedded?:boolean}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return LegacyPassports({searchParams});
 if(process.env.PILOT_PASSPORTS_ENABLED!=="true")redirect("/workspace");
 const params=await searchParams;const client=await serverClient();const {data:{user},error}=await client.auth.getUser();if(error||!user)redirect("/login");
 const classes=await client.from("pilot_classes").select("id,name,enabled_modules");const classroom=classes.data?.[0];if(!classes.error&&!classroom)redirect("/workspace");
 const enabled=classroom&&moduleEnabled(classroom.enabled_modules,"passport");
 const terms=enabled?await client.from("pilot_terms").select("*").eq("class_id",classroom.id).eq("active",true).maybeSingle():null;const term=terms?.data as Term|null;
 const [plans,students]=enabled&&term?await Promise.all([
  client.from("pilot_passports").select("id,name,first_week,last_week,archived").eq("class_id",classroom.id).eq("term_id",term.id).order("name"),
  client.from("pilot_students").select("id,seat,name").eq("class_id",classroom.id).is("deleted_at",null).order("seat"),
 ]):[null,null];
 const roster=students?.data??[];const rows:{passport_id:string;student_id:string;week:number;completed:boolean;missing_parent?:boolean}[]=[];let checkError=false;
 // Each plan has at most 25 weeks × 35 active students: no silent 1000-row truncation.
 for(let offset=0;enabled&&roster.length&&offset<(plans?.data?.length??0);offset+=5){
  const batches=await Promise.all((plans?.data??[]).slice(offset,offset+5).map(plan=>client.from("pilot_passport_checks").select("*").eq("class_id",classroom!.id).eq("passport_id",plan.id).in("student_id",roster.map(student=>student.id))));
  if(batches.some(result=>result.error)){checkError=true;break;}rows.push(...batches.flatMap(result=>result.data??[]));
 }
 const unavailable=classes.error||terms?.error||plans?.error||students?.error||checkError;const writable=true;
 const maxWeek=term?Math.min(25,termWeek(term.end_date,term)??25):25;const current=term?termWeek(taipeiToday(),term):null;
 return <section className={styles.page}>{!embedded&&<header className={styles.header}>{!embedded&&<h1>定期檢核</h1>}{term&&<span className={styles.scope}>{term.name} · {current?`第 ${current} 週`:'今天不在學期期間'}</span>}{!embedded&&process.env.PILOT_CUSTOM_TASKS_ENABLED==='true'&&classroom&&<Link href={moduleEnabled(classroom.enabled_modules,'checklists')?'/workspace/checklists':'/workspace/features/setup?feature=checklists'}>其他週期檢核</Link>}<Link href="/workspace/history">歷史學期</Link></header>}
 {params.notice==='deleted'&&<p role="status">護照已刪除。</p>}{params.notice==='saved'&&<p role="status">護照設定已儲存。</p>}{params.error&&<p role="alert">{params.error==='delete'?'未能刪除。已有檢核或關聯紀錄的護照請改用停用。':'設定未能儲存，請確認名稱與週次範圍後重試。'}</p>}
 {unavailable?<p role="alert">資料載入失敗，暫不顯示完成狀態與操作。</p>:!enabled?<p>本班未使用護照，可在班級設定選用。</p>:!term?<p>請先建立並啟用學期。</p>:<>
 {!embedded&&<details className={styles.settings}><summary>護照設定</summary><h2 style={{fontSize:15}}>新增護照</h2><form action={createPassport}><input type="hidden" name="classId" value={classroom!.id}/><input type="hidden" name="termId" value={term.id}/><label>名稱 <input name="name" required maxLength={60} placeholder="例如：國語護照"/></label><label>開始週 <input type="number" name="first" min={1} max={maxWeek} defaultValue={Math.min(3,maxWeek)} required style={{width:64}}/></label><label>結束週 <input type="number" name="last" min={1} max={maxWeek} defaultValue={Math.min(16,maxWeek)} required style={{width:64}}/></label><Submit>建立護照</Submit></form><p>週次 1～{maxWeek}；每學期最多 20 本（含停用）。已有紀錄的範圍保留，可停用後另建。</p>
 {(plans?.data??[]).map(plan=><details key={plan.id}><summary>{plan.name} · W{plan.first_week}–W{plan.last_week}{plan.archived?'（已停用）':''}</summary><form action={archivePassport}><input type="hidden" name="classId" value={classroom!.id}/><input type="hidden" name="passportId" value={plan.id}/><input type="hidden" name="state" value={String(!plan.archived)}/><label><input type="checkbox" name="confirm" value="yes" required/>確認{plan.archived?'復原':'停用，保留完成紀錄'}</label><Submit>{plan.archived?'復原':'停用'}</Submit></form><form action={deleteEmptyPassport}><input type="hidden" name="classId" value={classroom!.id}/><input type="hidden" name="passportId" value={plan.id}/><label><input type="checkbox" name="confirm" value="yes" required/>確認永久刪除「{plan.name}」（僅限無檢核紀錄）</label><Submit>刪除護照</Submit></form></details>)}
 </details>}
 {!writable&&<p className={styles.scope}>護照檢核目前僅供查看。</p>}
 <PassportReview classId={classroom!.id} students={roster} plans={(plans?.data??[]).filter(plan=>!plan.archived&&(!item||plan.id===item))} checks={rows} current={current} maxWeek={maxWeek} writable={writable}/>
 {!embedded&&(plans?.data??[]).some(plan=>plan.archived)&&<details className={styles.help}><summary>查看已停用護照（唯讀）</summary><PassportReview classId={classroom!.id} students={roster} plans={(plans?.data??[]).filter(plan=>plan.archived)} checks={rows} current={current} maxWeek={maxWeek} writable={false}/></details>}
 </>}

 </section>;
}
