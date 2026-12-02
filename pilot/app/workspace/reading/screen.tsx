import Link from "next/link";
import {redirect} from "next/navigation";
import {serverClient} from "../../../lib/supabase";
import {moduleEnabled} from "../../../lib/modules";
import {taipeiToday,type Term} from "../../../lib/calendar";
import {readingMonths} from "../../../lib/reading";
import {ReadingSections} from './review';
import styles from './review.module.css';
import {activeReadingKinds} from '../../../lib/reading-kinds';
import {ReadingKindSettings} from './kind-settings';
export async function ReadingScreen(){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')redirect("/workspace/reading");
 if(process.env.PILOT_READING_ENABLED!=="true")redirect("/workspace");
 const client=await serverClient();const {data:{user},error}=await client.auth.getUser();if(error||!user)redirect("/login");
 const classes=await client.from("pilot_classes").select("*");const classroom=classes.data?.[0];if(!classes.error&&!classroom)redirect("/workspace");const enabled=classroom&&moduleEnabled(classroom.enabled_modules,"reading");
 const terms=enabled?await client.from("pilot_terms").select("*").eq("class_id",classroom.id).eq("active",true).maybeSingle():null;const term=terms?.data as Term|null;
 const students=enabled&&term?await client.from("pilot_students").select("id,seat,name").eq("class_id",classroom.id).is("deleted_at",null).order("seat"):null;const roster=students?.data??[];
 const checks=enabled&&term&&roster.length?await client.from("pilot_reading_checks").select("student_id,kind,month,status").eq("class_id",classroom.id).eq("term_id",term.id).in("student_id",roster.map(student=>student.id)):null;
 const unavailable=classes.error||terms?.error||students?.error||checks?.error;const months=term?readingMonths(term.start_date,term.end_date):[];const today=taipeiToday();
 return <main className={styles.page}><header className={styles.header}><h1>閱讀／讀報</h1>{term&&<span className={styles.scope}>{term.name}</span>}<Link href="/workspace/history">歷史學期</Link></header>
 {unavailable?<p role="alert">資料載入失敗，暫不顯示矩陣與操作，避免誤判。</p>:!enabled?<p>請先在班級設定開啟閱讀／讀報。</p>:!term?<p>請先建立並啟用學期。</p>:<>{process.env.PILOT_READING_KINDS_ENABLED==='true'&&<ReadingKindSettings key={classroom!.reading_kinds_version} classId={classroom!.id} version={classroom!.reading_kinds_version??0} selected={activeReadingKinds(classroom!.reading_kinds)}/>}<ReadingSections kinds={activeReadingKinds(classroom!.reading_kinds)} classId={classroom!.id} termId={term.id} students={roster} months={months} checks={checks?.data??[]} today={today}/></>}
 <details className={styles.help}><summary>狀態與獎勵說明</summary><p>點選目前狀態，再選未完成、缺家長或已完成，選擇後即儲存。月份結束後仍未完成才列入下課／商店的待完成判定。出缺席不會改變閱讀狀態；只有班級另行開啟獎勵時才發金幣，退回會回沖，不給 XP。</p><Link href="/workspace/rewards/reading-automation">閱讀獎勵設定</Link> · <Link href="/workspace/debts">待完成總覽</Link></details>
 </main>;
}
