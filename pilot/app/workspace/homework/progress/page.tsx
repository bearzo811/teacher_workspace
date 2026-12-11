import {redirect} from "next/navigation";
import {workspaceContext} from "../../../../lib/workspace-context";
import {WorkbookSelect} from "../controls";
import {moduleEnabled} from "../../../../lib/modules";
import {taipeiToday} from "../../../../lib/calendar";
import {validHomeworkStatus} from "../../../../lib/homework";
import LegacyProgress from "./legacy";
import {HomeworkReview} from "../review";
import {reviewWorkbookHomework} from "../review-action";
import {HomeworkNavigation} from "../navigation";
import styles from "../page.module.css";

import ui from '../visual.module.css';
export const dynamic="force-dynamic";
export default async function Progress({searchParams}:{searchParams:Promise<{term?:string;book?:string;day?:string}>}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=="true")return LegacyProgress({searchParams});
 if(process.env.PILOT_HOMEWORK_CHECKS_ENABLED!=="true")redirect("/workspace");
 const params=await searchParams;const today=taipeiToday();
 const {client,classroom,classError}=await workspaceContext();
 const enabled=classroom&&moduleEnabled(classroom.enabled_modules,"homework");
 const [terms,books,students]=enabled?await Promise.all([
  client.from("pilot_terms").select("id,name,active,start_date").eq("class_id",classroom.id).eq("active",true),
  client.from("pilot_workbooks").select("id,subject,name,archived").eq("class_id",classroom.id).eq("archived",false).order("subject").order("name"),
  client.from("pilot_students").select("id,seat,name").eq("class_id",classroom.id).is("deleted_at",null).order("seat"),
 ]):[null,null,null];
 const term=terms?.data?.[0];
 const book=params.book?books?.data?.find(item=>item.id===params.book):books?.data?.find(item=>!item.archived);
 const selectionInvalid=Boolean(params.book&&!book);
 const assignments=enabled&&term&&book?await client.from("pilot_assignments").select("id,content,contact_day,due_day,archived,exceptions:pilot_homework_exceptions(assignment_id,student_id,kind,due_day,version,note,origin)",{count:"exact"}).eq("class_id",classroom.id).eq("term_id",term.id).eq("workbook_id",book.id).eq("archived",false).order("contact_day",{ascending:false}).order("id").range(0,999):null;
 const items=assignments?.data??[];const roster=students?.data??[];const checks:{assignment_id:string;student_id:string;status:string}[]=[];let checkError=false;
 if(enabled&&roster.length&&(assignments?.count??0)<=1000){for(let offset=0;offset<items.length;offset+=250){const batches=await Promise.all(Array.from({length:Math.ceil(Math.min(250,items.length-offset)/25)},(_,index)=>client.from("pilot_homework_checks").select("assignment_id,student_id,status").eq("class_id",classroom.id).in("assignment_id",items.slice(offset+index*25,offset+index*25+25).map(item=>item.id)).in("student_id",roster.map(student=>student.id))));if(batches.some(batch=>batch.error)){checkError=true;break;}checks.push(...batches.flatMap(batch=>batch.data??[]));}}
 const unavailable=classError||terms?.error||books?.error||students?.error||assignments?.error||checkError||(assignments?.count??0)>1000;


 return <main className={`${styles.page} ${ui.visual}`}><header className={ui.heading}><h1>作業檢核</h1><HomeworkNavigation current="workbook" day={today}/></header>
 {unavailable?<p role="alert">無法完整載入進度，暫不顯示百分比。單本超過 1000 項時無法完整載入，請聯繫管理者。</p>:!enabled?<p>請先開啟聯絡簿與作業模組。</p>:<>
 <div className={styles.bookBar}><WorkbookSelect books={books?.data??[]} selected={book?.id??""}/><span className={styles.scope}>{term?.name??"尚無啟用學期"} · 全部作業</span></div>
 {selectionInvalid?<p role="alert">所選簿本無效或已停用，請重新選擇。</p>:!term||!book?<p>請先建立學期與簿本。</p>:<>
 <HomeworkReview visual key={`${classroom.id}:${term.id}:${book.id}`} classId={classroom.id} completion={{}} readOnly={!term.active||book.archived} assignments={items.map(item=>({...item,title:item.content,workbook:`${book.subject}／${book.name}`}))} students={roster} checks={checks.map(check=>({...check,status:validHomeworkStatus(check.status)?check.status:'missing'}))} save={reviewWorkbookHomework}/>

 </>}
 </>}
 </main>;
}
