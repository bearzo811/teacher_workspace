import Link from "next/link";
import {redirect} from "next/navigation";
import {serverClient} from "../../../../lib/supabase";
import {moduleEnabled} from "../../../../lib/modules";
import {taipeiToday,validDate} from "../../../../lib/calendar";
import {validHomeworkStatus} from "../../../../lib/homework";
import LegacyProgress from "./legacy";
import {HomeworkReview} from "../review";
import {reviewWorkbookHomework} from "../review-action";
import {HomeworkNavigation} from "../navigation";
import styles from "../page.module.css";
import {workbookProgress} from "../../../../lib/workbook-progress";
export const dynamic="force-dynamic";
export default async function Progress({searchParams}:{searchParams:Promise<{term?:string;book?:string;day?:string}>}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=="true")return LegacyProgress({searchParams});
 if(process.env.PILOT_HOMEWORK_CHECKS_ENABLED!=="true")redirect("/workspace");
 const params=await searchParams;const today=taipeiToday();const validDay=!params.day||(validDate(params.day)&&params.day>= "2000-01-01"&&params.day<=today);const day=params.day??today;
 const client=await serverClient();const {data:{user},error}=await client.auth.getUser();if(error||!user)redirect("/login");
 const classes=await client.from("pilot_classes").select("id,name,enabled_modules");const classroom=classes.data?.[0];if(!classes.error&&!classroom)redirect("/workspace");
 const enabled=classroom&&moduleEnabled(classroom.enabled_modules,"homework");
 const [terms,books,students]=enabled?await Promise.all([
  client.from("pilot_terms").select("id,name,active,start_date").eq("class_id",classroom.id).order("start_date",{ascending:false}),
  client.from("pilot_workbooks").select("id,subject,name,archived").eq("class_id",classroom.id).order("subject").order("name"),
  client.from("pilot_students").select("id,seat,name").eq("class_id",classroom.id).is("deleted_at",null).order("seat"),
 ]):[null,null,null];
 const term=params.term?terms?.data?.find(item=>item.id===params.term):terms?.data?.find(item=>item.active);
 const book=params.book?books?.data?.find(item=>item.id===params.book):books?.data?.find(item=>!item.archived);
 const selectionInvalid=Boolean((params.term&&!term)||(params.book&&!book)||!validDay);
 const assignments=enabled&&term&&book&&validDay?await client.from("pilot_assignments").select("id,content,contact_day,due_day,archived",{count:"exact"}).eq("class_id",classroom.id).eq("term_id",term.id).eq("workbook_id",book.id).eq("archived",false).lte("due_day",day).order("contact_day").order("id").range(0,999):null;
 const items=assignments?.data??[];const roster=students?.data??[];const checks:{assignment_id:string;student_id:string;status:string}[]=[];let checkError=false;
 if(enabled&&roster.length&&(assignments?.count??0)<=1000){for(let offset=0;offset<items.length;offset+=250){const batches=await Promise.all(Array.from({length:Math.ceil(Math.min(250,items.length-offset)/50)},(_,index)=>client.from("pilot_homework_checks").select("assignment_id,student_id,status").eq("class_id",classroom.id).in("assignment_id",items.slice(offset+index*50,offset+index*50+50).map(item=>item.id)).in("student_id",roster.map(student=>student.id))));if(batches.some(batch=>batch.error)){checkError=true;break;}checks.push(...batches.flatMap(batch=>batch.data??[]));}}
 const unavailable=classes.error||terms?.error||books?.error||students?.error||assignments?.error||checkError||(assignments?.count??0)>1000;
 const progress=workbookProgress(roster,items,checks,day);

 return <main className={styles.page}><header className={styles.header}><h1>作業檢核</h1><HomeworkNavigation current="workbook" day={validDay?day:today}/></header>
 {unavailable?<p role="alert">無法完整載入進度，暫不顯示百分比。單本超過 1000 項時請選較早的統計日期。</p>:!enabled?<p>請先開啟聯絡簿與作業模組。</p>:<>
 <form method="get" className={styles.dateForm} style={{marginBottom:12}}><label>學期 <select name="term" defaultValue={term?.id??''} required><option value="" disabled>請選學期</option>{terms?.data?.map(item=><option key={item.id} value={item.id}>{item.name}{item.active?'（使用中）':'（歷史）'}</option>)}</select></label><label>簿本 <select name="book" defaultValue={book?.id??''} required><option value="" disabled>請選簿本</option>{books?.data?.map(item=><option key={item.id} value={item.id}>{item.subject}／{item.name}{item.archived?'（停用）':''}</option>)}</select></label><label>統計至 <input type="date" name="day" defaultValue={validDay?day:today} min="2000-01-01" max={today} required/></label><button>查看</button></form>
 {selectionInvalid?<p role="alert">所選日期、學期或簿本無效，未顯示其他資料。</p>:!term||!book?<p>請先建立學期與簿本。</p>:<>
 <p className={styles.scope}>{book.subject}／{book.name} · 截至 {day}{(!term.active||book.archived)&&' · 唯讀'}</p>
 <HomeworkReview key={`${classroom.id}:${term.id}:${book.id}:${day}`} classId={classroom.id} completion={{cutoff:day}} readOnly={!term.active||book.archived} assignments={progress.items.map(item=>({...item,title:item.content,workbook:`${book.subject}／${book.name}`}))} students={roster} checks={checks.map(check=>({...check,status:validHomeworkStatus(check.status)?check.status:'missing'}))} save={reviewWorkbookHomework}/>
 <details className={styles.help}><summary>完成率與範圍說明</summary><p>只統計此學期截至所選日期已到繳交日、未移除的作業。完成率＝已完成訂正份數／應繳份數；待確認與未訂正算已交，不算已完成。歷史學期與停用簿本維持唯讀。</p></details>
 </>}
 </>}
 </main>;
}
