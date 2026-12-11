import Link from "next/link";
import {redirect} from "next/navigation";
import {serverClient} from "../../../lib/supabase";
import {moduleEnabled} from "../../../lib/modules";
import {taipeiToday,type Term} from "../../../lib/calendar";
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
 const params=await searchParams;const today=taipeiToday();const cutoff=today;
 const client=await serverClient();const {data:{user},error}=await client.auth.getUser();
 if(error||!user) redirect("/login");
 const classes=await client.from("pilot_classes").select("*");const classroom=classes.data?.[0];
 if(!classes.error&&!classroom) redirect("/workspace");
 const homeworkEnabled=classroom&&moduleEnabled(classroom.enabled_modules,"homework")&&process.env.PILOT_HOMEWORK_CHECKS_ENABLED==="true";
 const passportEnabled=classroom&&moduleEnabled(classroom.enabled_modules,"passport")&&process.env.PILOT_PASSPORTS_ENABLED==="true";
 const readingEnabled=classroom&&moduleEnabled(classroom.enabled_modules,"reading")&&process.env.PILOT_READING_ENABLED==="true";
 const enabled=homeworkEnabled||passportEnabled||readingEnabled;
 const terms=enabled?await client.from("pilot_terms").select("*").eq("class_id",classroom.id).eq("active",true):null;
 const list=(terms?.data??[]) as Term[];const term=list.find(item=>item.active);
 const [assignments,students,books]=enabled&&term?await Promise.all([
  homeworkEnabled?client.from("pilot_assignments").select("id,content,contact_day,due_day,workbook_id,blocks_break,blocks_shop,exceptions:pilot_homework_exceptions(assignment_id,student_id,kind,due_day,version,note,origin)",{count:"exact"}).eq("class_id",classroom!.id).eq("term_id",term.id).eq("archived",false).lte("due_day",cutoff).order("contact_day",{ascending:false}).order("id").range(0,999):Promise.resolve(null),
  client.from("pilot_students").select("id,seat,name").eq("class_id",classroom.id).is("deleted_at",null).order("seat"),
  homeworkEnabled?client.from("pilot_workbooks").select("id,subject,name").eq("class_id",classroom!.id):Promise.resolve(null),
 ]):[null,null,null];
 const tooMany=(assignments?.count??0)>1000;
 const items=(assignments?.data??[]) as DebtAssignment[];
 const from=items.reduce((first,item)=>item.due_day<first?item.due_day:first,term?.start_date??today);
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
 const policy=process.env.PILOT_LEARNING_POLICY_ENABLED==='true'&&classroom?await client.from('pilot_learning_policy').select('enforce_break,enforce_shop').eq('class_id',classroom.id).maybeSingle():null;
 if(policy?.error)return <p role="alert">完成條件未載入，請重新整理核對。</p>;
 const names=term?await client.from('pilot_custom_tasks').select('*').eq('class_id',classroom.id).eq('term_id',term.id).eq('kind','check'):null;if(names?.error)return <p role="alert">項目名稱載入失敗。</p>;
 const rows=term?debtOverviewRows({students:students?.data??[],term,cutoff,assignments:items,checks:checkRows,books:books?.data??[],plans:(plans?.data??[]) as PassportPlan[],passportChecks:passportRows,readingChecks:(readingRows?.data??[]) as ReadingCheck[],includeReading:Boolean(readingEnabled),periodicTasks:names?.data??[],readingNames:Object.fromEntries((names?.data??[]).filter(t=>t.source_type==='reading').map(t=>[t.source_key,t.name])),readingKinds:classroom?.reading_kinds,preferences:(preferences?.data??[]) as DebtPreference[],policy:policy?.data??undefined}):[];
 return <main className={styles.page}><header className={styles.header}><h1>待完成總覽</h1></header>
 {params.notice==='ordered'&&<p role="status">個人顯示設定已儲存。</p>}{params.error==='order'&&<p role="alert">設定未能儲存，請核對最新資料後再試。</p>}
 {unavailable?<p role="alert">資料載入失敗，暫不顯示名單或資格判定，請重新整理。</p>:tooMany?<p role="alert">本學期超過 1000 項，無法完整載入，請聯繫管理者。</p>:!enabled?<p>請先在<Link href="/workspace/settings">班級設定</Link>開啟作業、護照或閱讀模組。</p>:!term?<p>請先建立並啟用學期。</p>:<>
 <div className={styles.scopeBar}><p className={styles.scope}>{term.name}</p>
 {rows.length>0&&<Link className={styles.printAll} href={`/workspace/debts/print?${new URLSearchParams({student:'all',term:term.id,from,day:cutoff})}`}>列印全班清單</Link>}
 </div>
 <DebtOverview rows={rows} classId={classroom.id} termId={term.id} from={from} day={cutoff} active={term.active} preferencesReady={preferencesReady}/>
 </>}
 </main>;
}
