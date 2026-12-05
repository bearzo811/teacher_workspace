import Link from "next/link";
import {redirect} from "next/navigation";
import {serverClient} from "../../../lib/supabase";
import {taipeiToday} from "../../../lib/calendar";
import LegacyAttendance from './legacy';
import {AttendanceReview} from './review';
import {AttendanceDatePicker} from './date-picker';
import {validAttendanceDay} from '../../../lib/attendance';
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
 return <main className={styles.page}><header className={styles.header}><h1>出缺席</h1><AttendanceDatePicker key={day} day={day}/><Link href="/workspace/history/attendance">每月紀錄</Link></header>{day!==taipeiToday()&&<Link href="/workspace/attendance" className={styles.note}>回到今天</Link>}
 {params.notice==='saved'&&<p role="status">出缺席已儲存。</p>}{params.error&&<p role="alert">出缺席未能儲存，請核對日期與學生後重試。</p>}
 {unavailable?<p role="alert">資料暫時無法載入，暫不顯示人數或操作，避免誤判。</p>:invalid?<p role="alert">日期無效，請選擇 2000～2100 年間的有效日期。</p>:<AttendanceReview key={`${classroom!.id}:${day}`} classId={classroom!.id} day={day} students={students?.data??[]} records={attendance?.data??[]}/>}
 </main>;
}
