import Link from "next/link";
import {redirect} from "next/navigation";
import {serverClient} from "../../../../lib/supabase";
import {moduleEnabled} from "../../../../lib/modules";
import {taipeiToday,type Term} from "../../../../lib/calendar";
import {validPrintScope,checklistRows} from "../../../../lib/debt-print";
import {studentLearning,type PassportPlan} from "../../../../lib/learning-debts";
import {studentWork,type DebtAssignment,type DebtCheck} from "../../../../lib/debts";
import {homeworkStatuses} from "../../../../lib/homework";
import {DebtSheets} from "./sheets";
import {PrintButton} from "./print-button";
export const dynamic="force-dynamic";
export default async function DebtPrint({searchParams}:{searchParams:Promise<{student?:string;term?:string;from?:string;day?:string}>}) {
 if(![process.env.PILOT_HOMEWORK_CHECKS_ENABLED,process.env.PILOT_PASSPORTS_ENABLED,process.env.PILOT_READING_ENABLED].includes("true")) redirect("/workspace");
 const params=await searchParams;const today=taipeiToday();
 const valid=validPrintScope(params,today);
 const client=await serverClient();const {data:{user},error}=await client.auth.getUser();
 if(error||!user) redirect("/login");
 const classes=await client.from("pilot_classes").select("*");const classroom=classes.data?.[0];
 const homework=classroom&&moduleEnabled(classroom.enabled_modules,"homework")&&process.env.PILOT_HOMEWORK_CHECKS_ENABLED==="true";
 const passport=classroom&&moduleEnabled(classroom.enabled_modules,"passport")&&process.env.PILOT_PASSPORTS_ENABLED==="true";
 const reading=classroom&&moduleEnabled(classroom.enabled_modules,"reading")&&process.env.PILOT_READING_ENABLED==="true";
 const enabled=homework||passport||reading;
 const [student,term,assignments,books]=valid&&enabled?await Promise.all([
  params.student==="all"?client.from("pilot_students").select("id,seat,name",{count:"exact"}).eq("class_id",classroom.id).is("deleted_at",null).order("seat").order("id").range(0,999):client.from("pilot_students").select("id,seat,name",{count:"exact"}).eq("class_id",classroom.id).eq("id",params.student!).is("deleted_at",null),
  client.from("pilot_terms").select("*").eq("class_id",classroom.id).eq("id",params.term!).maybeSingle(),
  homework?client.from("pilot_assignments").select("id,content,contact_day,due_day,workbook_id,blocks_break,blocks_shop,exceptions:pilot_homework_exceptions(assignment_id,student_id,kind,due_day,version,note,origin)",{count:"exact"}).eq("class_id",classroom.id).eq("term_id",params.term!).eq("archived",false).gte("due_day",params.from!).lte("due_day",params.day!).order("contact_day",{ascending:false}).order("id").range(0,999):Promise.resolve(null),
  homework?client.from("pilot_workbooks").select("id,subject,name").eq("class_id",classroom.id):Promise.resolve(null),
 ]):[null,null,null,null];
 const tooMany=(assignments?.count??0)>1000||(student?.count??0)>1000;const roster=student?.data??[];const items=(assignments?.data??[]) as DebtAssignment[];
 const checks:DebtCheck[]=[];let checkError=false;
 const passportRows:import("../../../../lib/learning-debts").PassportCheck[]=[];
 const readingRows:import("../../../../lib/learning-debts").ReadingCheck[]=[];
 const plans=passport&&roster.length&&term?.data&&!tooMany?await client.from("pilot_passports").select("id,name,first_week,last_week,archived").eq("class_id",classroom!.id).eq("term_id",term.data.id).eq("archived",false):null;
 let learningError=false;
 if(roster.length&&term?.data&&!tooMany&&!assignments?.error&&!plans?.error){
  // 20 students × 25 assignments or passport weeks keeps each request below 1000 rows.
  for(let start=0;start<roster.length;start+=20){
   const ids=roster.slice(start,start+20).map(row=>row.id);
   for(let offset=0;offset<items.length;offset+=25){
    const result=await client.from("pilot_homework_checks").select("assignment_id,student_id,status").eq("class_id",classroom!.id).in("student_id",ids).in("assignment_id",items.slice(offset,offset+25).map(item=>item.id));
    if(result.error){checkError=true;break;}checks.push(...(result.data??[]));
   }
   for(const plan of plans?.data??[]){
    const result=await client.from("pilot_passport_checks").select("*").eq("class_id",classroom!.id).in("student_id",ids).eq("passport_id",plan.id);
    if(result.error){learningError=true;break;}passportRows.push(...(result.data??[]));
   }
   if(reading){const result=await client.from("pilot_reading_checks").select("student_id,kind,month,status").eq("class_id",classroom!.id).in("student_id",ids).eq("term_id",term.data.id);if(result.error)learningError=true;else readingRows.push(...(result.data??[]));}
   if(checkError||learningError)break;
  }
 }
 const names=classroom&&term?.data?await client.from('pilot_custom_tasks').select('*').eq('class_id',classroom.id).eq('term_id',term.data.id).eq('kind','check'):null;
 const unavailable=names?.error||classes.error||student?.error||term?.error||assignments?.error||books?.error||checkError||plans?.error||learningError;
 const ready=valid&&enabled&&roster.length>0&&term?.data&&!unavailable&&!tooMany;
 const bookMap=new Map((books?.data??[]).map(book=>[book.id,`${book.subject}／${book.name}`]));
 const sheets=ready?roster.map(person=>{
  const work=studentWork(items,checks,person.id,params.day!);
  const learning=studentLearning(term!.data as Term,params.day!,person.id,(plans?.data??[]) as PassportPlan[],passportRows,readingRows,Boolean(reading),classroom?.reading_kinds,Object.fromEntries((names?.data??[]).filter(t=>t.source_type==='reading').map(t=>[t.source_key,t.name])),names?.data??[]);
  return {...person,rows:checklistRows(work.unfinished.map(item=>({id:item.id,label:`${bookMap.get(item.workbook_id)??"簿本"} ${item.content}`,status:homeworkStatuses.find(status=>status.id===item.status)?.name??"未交"})),learning)};
 }):[];
 const back=valid?`/workspace/debts?${new URLSearchParams({term:params.term!,from:params.from!,day:params.day!})}`:"/workspace/debts";
 return <main className="debt-print" style={{maxWidth:800,margin:"auto",padding:24,lineHeight:1.6}}>
  <nav className="no-print"><Link href={back}>← 返回所選總覽</Link>{ready&&<> · <PrintButton/></>}</nav>
  {unavailable?<p role="alert">資料載入失敗，暫不產生清單，請重新整理。</p>:!ready?<p role="alert">{tooMany?"資料範圍過大，請返回總覽縮短範圍。":"無法產生清單，請從總覽重新選擇有效學生、學期及日期，並確認相關模組已開啟。"}</p>:<DebtSheets sheets={sheets} className={classroom!.name} termName={term!.data!.name} from={params.from!} day={params.day!}/>}
 </main>;
}
