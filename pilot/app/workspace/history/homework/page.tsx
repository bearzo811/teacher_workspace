import {AutoQueryForm} from '../../auto-query-form';
import Link from 'next/link';
import {redirect} from 'next/navigation';
import {serverClient} from '../../../../lib/supabase';
import {moduleEnabled} from '../../../../lib/modules';
import {historyPage,historyTerm} from '../../../../lib/learning-history';
import type {Term} from '../../../../lib/calendar';
import {HomeworkHistoryTable} from './view';
export const dynamic='force-dynamic';
const pageSize=50;
export default async function HomeworkHistory({searchParams}:{searchParams:Promise<{term?:string;student?:string;page?:string}>}){
 const params=await searchParams,client=await serverClient(),{data:{user},error}=await client.auth.getUser();if(error||!user)redirect('/login');
 const classes=await client.from('pilot_classes').select('id,name,enabled_modules'),room=classes.data?.[0];if(!classes.error&&!room)redirect('/workspace');
 const enabled=!!room&&moduleEnabled(room.enabled_modules,'homework')&&process.env.PILOT_HOMEWORK_CHECKS_ENABLED==='true';
 const [terms,students]=room?await Promise.all([
  client.from('pilot_terms').select('*',{count:'exact'}).eq('class_id',room.id).order('start_date',{ascending:false}).order('id').range(0,99),
  enabled?client.from('pilot_students').select('id,seat,name,deleted_at',{count:'exact'}).eq('class_id',room.id).order('seat').order('id').range(0,999):null,
 ]):[null,null];
 const list=(terms?.data??[]) as Term[],selection=historyTerm(list,params.term),term=selection.term,page=historyPage(params.page);
 const roster=students?.data??[],student=roster.find(s=>s.id===params.student);
 const selectionError=classes.error||terms?.error||students?.error||(terms?.count??0)>100||(students?.count??0)>1000;
 const assignments=enabled&&!selectionError&&room&&term&&student&&page?await client.from('pilot_assignments').select('id,workbook_id,content,contact_day,due_day,archived',{count:'exact'}).eq('class_id',room.id).eq('term_id',term.id).order('contact_day',{ascending:false}).order('id').range((page-1)*pageSize,page*pageSize-1):null;
 const items=assignments?.data??[],bookIds=[...new Set(items.map(a=>a.workbook_id))];
 const [checks,books]=room&&student&&items.length?await Promise.all([
  client.from('pilot_homework_checks').select('assignment_id,status',{count:'exact'}).eq('class_id',room.id).eq('student_id',student.id).in('assignment_id',items.map(a=>a.id)).range(0,999),
  client.from('pilot_workbooks').select('id,subject,name,archived',{count:'exact'}).eq('class_id',room.id).in('id',bookIds).range(0,999),
 ]):[null,null];
 const total=assignments?.count??0,unavailable=assignments?.error||checks?.error||books?.error||(checks?.count??0)>items.length||(books&&books.count!==bookIds.length);
 const validPage=page!==null&&(page===1||(page-1)*pageSize<total),base=term&&student?`/workspace/history/homework?term=${term.id}&student=${student.id}`:'/workspace/history/homework';
 return <main style={{maxWidth:1400,margin:'auto',padding:24,lineHeight:1.8}}><Link href="/workspace">← 工作台</Link><h1>歷史學期：學生作業紀錄</h1><p>{room?.name}</p><p>唯讀查閱，不修改作業、完成狀態或獎勵。缺少紀錄顯示「未登記」，不直接判定未交。已移除作業仍可查閱，但不代表目前仍需繳交。</p><p>姓名與座號使用目前保存資料，包含已移除學生，並非當時名冊快照，不推定該學生實際參與此學期。</p>
 {selectionError?<p role="alert">選單資料無法完整載入，暫不顯示紀錄。</p>:!enabled?<p>請先開啟聯絡簿與作業模組。</p>:<><AutoQueryForm><label>學期 <select name="term" defaultValue={term?.id??''} required><option value="" disabled>請選擇學期</option>{list.map(t=><option key={t.id} value={t.id}>{t.name} · {t.start_date}～{t.end_date}</option>)}</select></label> <label>學生 <select name="student" defaultValue={student?.id??''} required><option value="" disabled>請選擇學生</option>{roster.map(s=><option key={s.id} value={s.id}>{s.seat} {s.name}{s.deleted_at?'（已移除）':''}</option>)}</select></label></AutoQueryForm>
 {selection.invalid?<p role="alert">找不到此班的指定學期，請重新選擇。</p>:!term?<p>尚無學期。</p>:params.student!==undefined&&!student?<p role="alert">找不到此班的指定學生，請重新選擇。</p>:!student?<p>請選擇學生。</p>:!validPage?<p role="alert">分頁無效，請<Link href={base}>回第一頁</Link>。</p>:unavailable?<p role="alert">作業紀錄無法完整載入，暫不顯示表格。</p>:<><h2>{student.seat} {student.name} · {term.name}</h2><p>共 {total} 份保存作業（含已移除），第 {page}／{Math.max(1,Math.ceil(total/pageSize))} 頁。</p><HomeworkHistoryTable assignments={items} books={books?.data??[]} checks={checks?.data??[]}/><p>{page!>1&&<Link href={`${base}&page=${page!-1}`}>上一頁</Link>}　{page!*pageSize<total&&<Link href={`${base}&page=${page!+1}`}>下一頁</Link>}</p></>}
 </>}<p><Link href="/workspace/history">護照／閱讀歷史紀錄</Link></p></main>;
}
