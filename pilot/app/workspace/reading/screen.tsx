import Link from "next/link";
import {redirect} from "next/navigation";
import {serverClient} from "../../../lib/supabase";
import {moduleEnabled} from "../../../lib/modules";
import {taipeiToday,type Term} from "../../../lib/calendar";
import {readingMonths} from "../../../lib/reading";
import {ReadingSections} from './review';
import styles from './review.module.css';
import {activeReadingKinds} from '../../../lib/reading-kinds';
export async function ReadingScreen({kind,itemName,embedded=false}:{kind?:'newspaper'|'reflection';itemName?:string;embedded?:boolean}={}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')redirect("/workspace/reading");
 if(process.env.PILOT_READING_ENABLED!=="true")redirect("/workspace");
 const client=await serverClient();const {data:{user},error}=await client.auth.getUser();if(error||!user)redirect("/login");
 const classes=await client.from("pilot_classes").select("*");const classroom=classes.data?.[0];if(!classes.error&&!classroom)redirect("/workspace");const enabled=classroom&&moduleEnabled(classroom.enabled_modules,"reading");
 const terms=enabled?await client.from("pilot_terms").select("*").eq("class_id",classroom.id).eq("active",true).maybeSingle():null;const term=terms?.data as Term|null;
 const students=enabled&&term?await client.from("pilot_students").select("id,seat,name").eq("class_id",classroom.id).is("deleted_at",null).order("seat"):null;const roster=students?.data??[];
 const checks=enabled&&term&&roster.length?await client.from("pilot_reading_checks").select("student_id,kind,month,status").eq("class_id",classroom.id).eq("term_id",term.id).in("student_id",roster.map(student=>student.id)):null;
 const unavailable=classes.error||terms?.error||students?.error||checks?.error;const months=term?readingMonths(term.start_date,term.end_date):[];const today=taipeiToday();
 return <section className={styles.page}>{!embedded&&<header className={styles.header}>{!embedded&&<h1>定期檢核</h1>}{term&&<span className={styles.scope}>{term.name}</span>}<Link href="/workspace/history">歷史學期</Link></header>}
 {unavailable?<p role="alert">資料載入失敗，暫不顯示矩陣與操作，避免誤判。</p>:!enabled?<p>請先在班級設定開啟閱讀／讀報。</p>:!term?<p>請先建立並啟用學期。</p>:<><ReadingSections names={kind&&itemName?{[kind]:itemName}:undefined} kinds={activeReadingKinds(classroom!.reading_kinds).filter(k=>!kind||k===kind)} classId={classroom!.id} termId={term.id} students={roster} months={months} checks={checks?.data??[]} today={today}/></>}

 </section>;
}
