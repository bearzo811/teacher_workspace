import Link from "next/link";
import {redirect} from "next/navigation";
import {serverClient} from "../../../lib/supabase";
import {moduleEnabled} from "../../../lib/modules";
import {taipeiToday,validDate} from "../../../lib/calendar";
import {validHomeworkStatus,type HomeworkStatus} from "../../../lib/homework";
import LegacyHomework from './legacy';
import {HomeworkReview} from './review';
import {reviewHomework} from './review-action';
import styles from './page.module.css';
import {HomeworkNavigation} from './navigation';
export const dynamic="force-dynamic";
export default async function Homework({searchParams}:{searchParams:Promise<{day?:string;notice?:string;error?:string}>}) {
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return LegacyHomework({searchParams});
 if(process.env.PILOT_HOMEWORK_CHECKS_ENABLED!=="true") redirect("/workspace");
 const params=await searchParams;const day=params.day&&validDate(params.day)?params.day:taipeiToday();
 const client=await serverClient();const {data:{user},error}=await client.auth.getUser();
 if(error||!user) redirect("/login");
 const classes=await client.from("pilot_classes").select("id,name,enabled_modules");const classroom=classes.data?.[0];
 if(!classes.error&&!classroom) redirect("/workspace");
 const enabled=classroom&&moduleEnabled(classroom.enabled_modules,"homework");
 const [assignments,students,books]=enabled?await Promise.all([
  client.from("pilot_assignments").select("id,workbook_id,content,contact_day,due_day").eq("class_id",classroom.id).eq("due_day",day).eq("archived",false).order("contact_day").order("id").range(0,1000),
  client.from("pilot_students").select("id,seat,name").eq("class_id",classroom.id).is("deleted_at",null).order("seat"),
  client.from("pilot_workbooks").select("id,subject,name").eq("class_id",classroom.id),
 ]):[null,null,null];
 const ids=(assignments?.data??[]).map(item=>item.id);
 // At most 50 assignments × 15 students per batch: never silently hit PostgREST's 1000-row cap.
 const checkBatches=enabled&&students?.data?.length&&ids.length<=1000?await Promise.all(Array.from({length:Math.ceil(ids.length/50)},(_,index)=>client.from("pilot_homework_checks").select("assignment_id,student_id,status").eq("class_id",classroom.id).in("assignment_id",ids.slice(index*50,index*50+50)).in("student_id",(students?.data??[]).map(student=>student.id)))):[];
 const unavailable=classes.error||assignments?.error||students?.error||books?.error||checkBatches.some(batch=>batch.error)||ids.length>1000;
 const statusMap=new Map(checkBatches.flatMap(batch=>batch.data??[]).map(check=>[`${check.assignment_id}:${check.student_id}`,check.status]));
 const status=(assignment:string,student:string):HomeworkStatus=>{const value=statusMap.get(`${assignment}:${student}`)??"missing";return validHomeworkStatus(value)?value:"missing";};
 return <main className={styles.page}>
  <header className={styles.header}><h1>作業檢核</h1><form method="get" className={styles.dateForm}><label>繳交日 <input key={day} type="date" name="day" defaultValue={day} required/></label><button>查看</button></form><details className={styles.more}><summary>更多紀錄</summary><Link href="/workspace/history/homework">歷史作業紀錄</Link></details><HomeworkNavigation current="daily" day={day>taipeiToday()?taipeiToday():day}/></header>
  {params.notice==="saved"&&<p role="status">狀態已儲存。</p>}{params.error&&<p role="alert">狀態未能儲存，請重新整理後確認作業、學生及模組仍可使用，再重試。</p>}
  {unavailable?<p role="alert">作業資料暫時無法載入，目前不顯示檢核表，避免誤判為未交。</p>:!enabled?<p>請先在工作台開啟「聯絡簿與作業」。</p>:<>
   {!ids.length&&<p>此繳交日沒有應繳作業。請到<Link href="/workspace/contact-book">聯絡簿</Link>確認指派與繳交日期。</p>}
   {!!ids.length&&<HomeworkReview key={`${classroom.id}:${day}`} classId={classroom.id} assignments={(assignments?.data??[]).map(item=>{const book=books?.data?.find(b=>b.id===item.workbook_id);return {...item,workbook:`${book?.subject??''}／${book?.name??'簿本'}`,title:`${book?.subject??''}／${book?.name??'簿本'} ${item.content}`};})} students={students?.data??[]} checks={ids.flatMap(assignment=>(students?.data??[]).map(student=>({assignment_id:assignment,student_id:student.id,status:status(assignment,student.id)})))} save={reviewHomework}/>}
   <details className={styles.help}><summary>檢核與獎勵說明</summary><p>此表依上方繳交日顯示，不是當日聯絡簿新指派的作業。{process.env.PILOT_HOMEWORK_REWARDS_ENABLED==="true"?<>本班若<Link href="/workspace/rewards/homework-automation">另行確認啟用作業完成獎勵</Link>，新改為已完成會給金幣，退回會回沖；待確認與未訂正完成不給完成獎勵。</>:<>本階段尚未啟用作業自動獎勵。</>}配對白板僅能把今天應繳作業登記為待確認。未交扣點須由老師另行確認啟用。</p></details>
  </>}
 </main>;
}
