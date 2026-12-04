import {AutoQueryForm} from '../auto-query-form';
import Link from "next/link";
import {redirect} from "next/navigation";
import {serverClient} from "../../../lib/supabase";
import {moduleEnabled} from "../../../lib/modules";
import {taipeiToday,validDate,type Term} from "../../../lib/calendar";
import {type DebtAssignment,type DebtCheck} from "../../../lib/debts";
import {type PassportPlan,type PassportCheck,type ReadingCheck} from "../../../lib/learning-debts";
import LegacyDebts from './legacy';
import {DebtOverview} from './overview';
import {debtOverviewRows} from '../../../lib/debt-overview';
import styles from './overview.module.css';
import {type DebtPreference} from '../../../lib/debt-order';
export const dynamic="force-dynamic";
export default async function Debts({searchParams}:{searchParams:Promise<{term?:string;from?:string;day?:string;notice?:string;error?:string}>}) {
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return LegacyDebts({searchParams});
 if(![process.env.PILOT_HOMEWORK_CHECKS_ENABLED,process.env.PILOT_PASSPORTS_ENABLED,process.env.PILOT_READING_ENABLED].includes("true")) redirect("/workspace");
 const params=await searchParams;const today=taipeiToday();const cutoff=params.day&&validDate(params.day)?params.day:today;
 const client=await serverClient();const {data:{user},error}=await client.auth.getUser();
 if(error||!user) redirect("/login");
 const classes=await client.from("pilot_classes").select("*");const classroom=classes.data?.[0];
 if(!classes.error&&!classroom) redirect("/workspace");
 const homeworkEnabled=classroom&&moduleEnabled(classroom.enabled_modules,"homework")&&process.env.PILOT_HOMEWORK_CHECKS_ENABLED==="true";
 const passportEnabled=classroom&&moduleEnabled(classroom.enabled_modules,"passport")&&process.env.PILOT_PASSPORTS_ENABLED==="true";
 const readingEnabled=classroom&&moduleEnabled(classroom.enabled_modules,"reading")&&process.env.PILOT_READING_ENABLED==="true";
 const enabled=homeworkEnabled||passportEnabled||readingEnabled;
 const terms=enabled?await client.from("pilot_terms").select("*").eq("class_id",classroom.id).order("start_date",{ascending:false}):null;
 const list=(terms?.data??[]) as Term[];const term=list.find(item=>item.id===params.term)??list.find(item=>item.active)??list[0];
 const from=params.from&&validDate(params.from)?params.from:term?.start_date??today;
 const invalid=from>cutoff;
 const invalidTerm=Boolean(params.term&&!list.some(item=>item.id===params.term));
 const [assignments,students,books]=enabled&&term&&!invalid&&!invalidTerm?await Promise.all([
  homeworkEnabled?client.from("pilot_assignments").select("id,content,contact_day,due_day,workbook_id,blocks_break,blocks_shop",{count:"exact"}).eq("class_id",classroom!.id).eq("term_id",term.id).eq("archived",false).gte("due_day",from).lte("due_day",cutoff).order("contact_day",{ascending:false}).order("id").range(0,999):Promise.resolve(null),
  client.from("pilot_students").select("id,seat,name").eq("class_id",classroom.id).is("deleted_at",null).order("seat"),
  homeworkEnabled?client.from("pilot_workbooks").select("id,subject,name").eq("class_id",classroom!.id):Promise.resolve(null),
 ]):[null,null,null];
 const tooMany=(assignments?.count??0)>1000;
 const items=(assignments?.data??[]) as DebtAssignment[];
 const ids=items.map(item=>item.id);const studentIds=(students?.data??[]).map(student=>student.id);
 const checkRows:DebtCheck[]=[];let checkError=false;
 // Bound concurrent requests and rows per query; archived student histories are not loaded.
 if(enabled&&!tooMany&&studentIds.length) {
  for(let offset=0;offset<ids.length;offset+=250) {
   const results=await Promise.all(Array.from({length:Math.ceil(Math.min(250,ids.length-offset)/25)},(_,index)=>client.from("pilot_homework_checks").select("assignment_id,student_id,status").eq("class_id",classroom.id).in("assignment_id",ids.slice(offset+index*25,offset+index*25+25)).in("student_id",studentIds)));
   if(results.some(result=>result.error)) {checkError=true;break;}
   checkRows.push(...results.flatMap(result=>result.data??[]));
  }
 }
 const plans=passportEnabled&&term&&classroom?await client.from("pilot_passports").select("id,name,first_week,last_week,archived").eq("class_id",classroom.id).eq("term_id",term.id).eq("archived",false):null;
 const passportRows:PassportCheck[]=[];let passportError=false;
 for(let offset=0;classroom&&studentIds.length&&offset<(plans?.data?.length??0);offset+=5){const results=await Promise.all((plans?.data??[]).slice(offset,offset+5).map(plan=>client.from("pilot_passport_checks").select("*").eq("class_id",classroom.id).eq("passport_id",plan.id).in("student_id",studentIds)));if(results.some(result=>result.error)){passportError=true;break;}passportRows.push(...results.flatMap(result=>result.data??[]));}
 const readingRows=readingEnabled&&term&&classroom&&studentIds.length?await client.from("pilot_reading_checks").select("student_id,kind,month,status").eq("class_id",classroom.id).eq("term_id",term.id).in("student_id",studentIds):null;
 const preferencesReady=process.env.PILOT_DEBT_PREFERENCES_ENABLED==="true";
 const preferences=preferencesReady&&classroom&&term?await client.from("pilot_debt_preferences").select("student_id,term_id,ordered_keys,show_more,version").eq("class_id",classroom.id).eq("term_id",term.id):null;
 const unavailable=preferences?.error||classes.error||terms?.error||assignments?.error||students?.error||books?.error||checkError||plans?.error||passportError||readingRows?.error;
 const rows=term?debtOverviewRows({students:students?.data??[],term,cutoff,assignments:items,checks:checkRows,books:books?.data??[],plans:(plans?.data??[]) as PassportPlan[],passportChecks:passportRows,readingChecks:(readingRows?.data??[]) as ReadingCheck[],includeReading:Boolean(readingEnabled),readingKinds:classroom?.reading_kinds,preferences:(preferences?.data??[]) as DebtPreference[]}):[];
 return <main className={styles.page}><header className={styles.header}><h1>待完成總覽</h1>{enabled&&<AutoQueryForm className={styles.scopeForm}><label>學期<select name="term" defaultValue={term?.id} required>{list.map(item=><option key={item.id} value={item.id}>{item.name}{item.active?'（啟用）':''}</option>)}</select></label><label>繳交日起<input type="date" name="from" defaultValue={from} required/></label><label>截至<input type="date" name="day" defaultValue={cutoff} max={today} required/></label></AutoQueryForm>}</header>
 {params.notice==='ordered'&&<p role="status">個人顯示設定已儲存。</p>}{params.error==='order'&&<p role="alert">設定未能儲存，請核對最新資料後再試。</p>}
 {unavailable?<p role="alert">資料載入失敗，暫不顯示名單或資格判定，請重新整理。</p>:invalidTerm?<p role="alert">所選學期不存在，請重新選擇；未顯示其他學期的判定。</p>:invalid?<p role="alert">開始日不能晚於截止日。</p>:cutoff>today?<p role="alert">請選今天或更早的截止日。</p>:tooMany?<p role="alert">範圍超過 1000 項，請縮短日期；為避免漏列，暫不顯示判定。</p>:!enabled?<p>請先在<Link href="/workspace/settings">班級設定</Link>開啟作業、護照或閱讀模組。</p>:!term?<p>請先建立學期。</p>:<>
 <div className={styles.scopeBar}><p className={styles.scope}>{term.name} · {from}～{cutoff}</p>
 {rows.length>0&&<Link className={styles.printAll} href={`/workspace/debts/print?${new URLSearchParams({student:'all',term:term.id,from,day:cutoff})}`}>列印全班清單</Link>}
 <details className={styles.scope}><summary>範圍與資格說明</summary><p>本頁資格依所選範圍判定；實際商店仍依目前啟用學期的全部到期項目。待確認與未訂正算已交，但未完成。護照列至截止日當週，閱讀／讀報只列已結束月份。</p></details></div>
 <DebtOverview rows={rows} classId={classroom.id} termId={term.id} from={from} day={cutoff} active={term.active} preferencesReady={preferencesReady}/>
 </>}
 </main>;
}
