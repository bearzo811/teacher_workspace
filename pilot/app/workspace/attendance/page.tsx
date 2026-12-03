import Link from "next/link";
import {redirect} from "next/navigation";
import {serverClient} from "../../../lib/supabase";
import {taipeiToday} from "../../../lib/calendar";
import LegacyAttendance from './legacy';
import {AttendanceReview} from './review';
import {validAttendanceDay,adjacentAttendanceDay} from '../../../lib/attendance';
import styles from './review.module.css';
export const dynamic="force-dynamic";
export default async function Attendance({searchParams}:{searchParams:Promise<{day?:string;error?:string;notice?:string}>}) {
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return LegacyAttendance({searchParams});
 if(process.env.PILOT_ATTENDANCE_ENABLED!=="true") redirect("/workspace");
 const params=await searchParams;const invalid=params.day!==undefined&&!validAttendanceDay(params.day);const day=params.day&&validAttendanceDay(params.day)?params.day:taipeiToday();
 const client=await serverClient();const {data:{user},error}=await client.auth.getUser();
 if(error||!user) redirect("/login");
 const classes=await client.from("pilot_classes").select("id,name");const classroom=classes.data?.[0];
 if(!classes.error&&!classroom) redirect("/workspace");
 const [students,attendance]=classroom&&!invalid?await Promise.all([
  client.from("pilot_students").select("id,seat,name").eq("class_id",classroom.id).is("deleted_at",null).order("seat"),
  client.from("pilot_attendance").select("student_id,absent").eq("class_id",classroom.id).eq("day",day),
 ]):[null,null];
 const unavailable=classes.error||students?.error||attendance?.error;
 const previous=adjacentAttendanceDay(day,-1),next=adjacentAttendanceDay(day,1);
 return <main className={styles.page}><header className={styles.header}><h1>出缺席</h1><form key={day} method="get" className={styles.dateForm}><label>日期 <input type="date" name="day" defaultValue={day} min="2000-01-01" max="2100-12-31" required/></label><button>查看</button></form><Link href="/workspace/history/attendance">每月紀錄</Link></header><nav className={styles.dates} aria-label="切換出缺席日期">{previous&&<Link href={`/workspace/attendance?day=${previous}`}>前一天</Link>}<Link href="/workspace/attendance">今天</Link>{next&&<Link href={`/workspace/attendance?day=${next}`}>後一天</Link>}<span className={styles.note}>{day===taipeiToday()?'正在查看今天':`正在查看 ${day}`}</span></nav>
 {params.notice==='saved'&&<p role="status">出缺席已儲存。</p>}{params.error&&<p role="alert">出缺席未能儲存，請核對日期與學生後重試。</p>}
 {unavailable?<p role="alert">資料暫時無法載入，暫不顯示人數或操作，避免誤判。</p>:invalid?<p role="alert">日期無效，請選擇 2000～2100 年間的有效日期。</p>:<AttendanceReview key={`${classroom!.id}:${day}`} classId={classroom!.id} day={day} students={students?.data??[]} records={attendance?.data??[]}/>}
 <details className={styles.help}><summary>出缺席與其他功能的關係</summary><p>出缺席獨立管理，返校日、學期外日期也能記錄。未確認者仍依原規則暫按出席計算。請假不會修改日常任務勾選，也不會自動免除作業。</p><p>{process.env.PILOT_DUTY_SUBSTITUTES_ENABLED==='true'?'今天請假的同學有已發布值日工作時，大屏會出現自願代班；老師確認完成才發代班金幣。':''}補登出席不會自動取消已接下的代班，請到值日表處理。補登過去請假也不會自動重算已結算的扣點，需核對帳本。</p></details></main>;
}
