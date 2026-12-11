import Link from "next/link";
import {redirect} from "next/navigation";
import {serverClient} from "../../../lib/supabase";
import {moduleEnabled} from "../../../lib/modules";
import {taipeiToday,schoolDay,type Term} from "../../../lib/calendar";
import {ReturnTaskPanel} from '../return-days/task-panel';
import LegacyRoutines from "./legacy";
import {RoutineReview} from "./review";
import {RoutineDatePicker} from "./date-picker";
import styles from "./review.module.css";
import {validAttendanceDay} from "../../../lib/attendance";
export const dynamic="force-dynamic";
export default async function Routines({searchParams,item,embedded=false}:{searchParams:Promise<{day?:string;notice?:string;error?:string}>;item?:string;embedded?:boolean}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=="true")return LegacyRoutines({searchParams});
 if(process.env.PILOT_ROUTINES_ENABLED!=="true")redirect("/workspace");
 const params=await searchParams;const invalid=params.day!==undefined&&!validAttendanceDay(params.day);const day=params.day&&validAttendanceDay(params.day)?params.day:taipeiToday();
 const client=await serverClient();const {data:{user},error}=await client.auth.getUser();if(error||!user)redirect("/login");
 const classes=await client.from("pilot_classes").select("id,name,enabled_modules");const classroom=classes.data?.[0];
 if(!classes.error&&!classroom)redirect("/workspace");
 const enabled=classroom&&moduleEnabled(classroom.enabled_modules,"routines");
 const terms=enabled?await client.from("pilot_terms").select("*").eq("class_id",classroom.id).eq("active",true).maybeSingle():null;
 const term=terms?.data as Term|null;
 const [students,attendance,checks,overrides,contact]=enabled&&term&&!invalid?await Promise.all([
  client.from("pilot_students").select("id,seat,name").eq("class_id",classroom.id).is("deleted_at",null).order("seat"),
  client.from("pilot_attendance").select("student_id,absent").eq("class_id",classroom.id).eq("day",day),
  client.from("pilot_routine_checks").select("student_id,task_key,completed").eq("class_id",classroom.id).eq("term_id",term.id).eq("day",day),
  client.from("pilot_day_overrides").select("day,is_school_day,note").eq("term_id",term.id).eq("day",day),
  moduleEnabled(classroom.enabled_modules,"homework")?client.from("pilot_contact_days").select("day").eq("class_id",classroom.id).eq("term_id",term.id).eq("day",day).maybeSingle():Promise.resolve(null),
 ]):[null,null,null,null,null];
 const basicContact=enabled&&term&&!invalid&&process.env.PILOT_PROGRESSIVE_MODULES_ENABLED==='true'?await client.from('pilot_contact_entries').select('content').eq('class_id',classroom.id).eq('day',day).maybeSingle():null;
 const unavailable=basicContact?.error||classes.error||terms?.error||students?.error||attendance?.error||checks?.error||overrides?.error||contact?.error;
 const school=term&&schoolDay(day,term,overrides?.data??[]);
 const returnDay=enabled&&process.env.PILOT_RETURN_DAYS_ENABLED==='true'?await client.from('pilot_return_days').select('label,enabled').eq('class_id',classroom!.id).eq('day',day).maybeSingle():null;
 if(returnDay?.error)return <section className={styles.page}><p role="alert">日期設定無法載入，請重新整理。</p></section>;
 if(returnDay?.data?.enabled&&!school&&!invalid&&!unavailable)return <section className={styles.page}><header className={styles.header}>{!embedded&&<h1>生活任務</h1>}<RoutineDatePicker key={day} day={day}/><span>{returnDay.data.label}</span></header><div className={styles.links}><Link href={`/workspace/attendance?day=${day}`}>出缺席</Link><Link href={`/workspace/calendar?month=${day.slice(0,7)}&day=${day}`}>日期設定</Link></div><ReturnTaskPanel classId={classroom!.id} day={day} taskFilter={item}/></section>;
 return <section className={styles.page}><header className={styles.header}>{!embedded&&<h1>生活任務</h1>}<RoutineDatePicker key={day} day={day}/>{!embedded&&process.env.PILOT_CUSTOM_TASKS_ENABLED==='true'&&classroom&&<Link href={moduleEnabled(classroom.enabled_modules,'checklists')?'/workspace/checklists':'/workspace/features/setup?feature=checklists'}>自訂任務</Link>}{!embedded&&<Link href="/workspace/history/routines">歷史紀錄</Link>}</header>
 <div className={styles.links}>{!embedded&&<span>{day}</span>}<Link href={`/workspace/attendance?day=${day}`}>出缺席</Link></div>
 {params.notice==="saved"&&<p role="status">任務已儲存。</p>}{params.error&&<p role="alert">任務未能儲存，請核對日期、學生與最新紀錄後重試。</p>}
 {unavailable?<p role="alert">資料暫時無法載入，暫不顯示統計或操作，避免誤判。</p>:invalid?<p role="alert">日期無效，請選擇 2000～2100 年間的有效日期。</p>:!enabled?<p>請先在工作台開啟「每日任務」。</p>:!term?<p>請先建立並啟用學期，或在行事曆設定返校日。</p>:!school?<p>此日不是啟用學期的上課日，不開放一般任務。可在行事曆設定返校日，出缺席仍可獨立記錄。</p>:<RoutineReview key={`${classroom!.id}:${term.id}:${day}`} classId={classroom!.id} termId={term.id} day={day} students={students?.data??[]} records={checks?.data??[]} absences={attendance?.data??[]} taskFilter={item} contactReady={Boolean(contact?.data||basicContact?.data?.content)}/>}

 </section>;
}
