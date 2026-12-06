import LegacyWorkbooks from './legacy';
import {WorkbookReview} from './review';
import styles from './review.module.css';
import Link from "next/link";
import {redirect} from "next/navigation";
import {serverClient} from "../../../lib/supabase";
import {moduleEnabled} from "../../../lib/modules";
export const dynamic="force-dynamic";
type Workbook={id:string;subject:string;name:string;archived:boolean};
export default async function Workbooks({searchParams}:{searchParams:Promise<{error?:string;notice?:string}>}) {
  if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return LegacyWorkbooks({searchParams});
  if(process.env.PILOT_WORKBOOKS_ENABLED!=="true") redirect("/workspace");
  const params=await searchParams;
  const client=await serverClient();
  const {data:{user},error}=await client.auth.getUser();
  if(error||!user) redirect("/login");
  const classes=await client.from("pilot_classes").select("id,name,enabled_modules");
  const classroom=classes.data?.[0];
  if(!classes.error&&!classroom) redirect("/workspace");
  const enabled=classroom&&(moduleEnabled(classroom.enabled_modules,"homework")||process.env.PILOT_PROGRESSIVE_MODULES_ENABLED==='true'&&moduleEnabled(classroom.enabled_modules,"contact"));
  const result=enabled?await client.from("pilot_workbooks").select("id,subject,name,archived").eq("class_id",classroom.id).order("subject").order("name"):null;
  const books=(result?.data??[]) as Workbook[];
  const active=books.filter(book=>!book.archived),archived=books.filter(book=>book.archived);
  const unavailable=classes.error||result?.error;
  return <main className={styles.page}>{unavailable?<p role="alert">簿本暫時無法載入，請重新整理。</p>:!enabled?<p>請先在班級設定開啟聯絡簿與作業。</p>:<WorkbookReview classId={classroom!.id} books={books}/>}</main>;
}
