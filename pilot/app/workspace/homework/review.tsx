'use client';
import {useActionState,useCallback,useEffect,useId,useState} from 'react';
import {useRouter} from 'next/navigation';
import {homeworkStatuses,isHandedIn,type HomeworkStatus} from '../../../lib/homework';
import type {HomeworkResult} from './review-action';
import styles from './review.module.css';
export type ReviewAssignment={id:string;title:string;contact_day:string;due_day:string};
export type ReviewStudent={id:string;seat:number;name:string};
export type ReviewCheck={assignment_id:string;student_id:string;status:HomeworkStatus};
const statusName=(status:HomeworkStatus)=>homeworkStatuses.find(s=>s.id===status)!.name;
function StudentRow({student,assignment,classId,status,save,onSaved}:{student:ReviewStudent;assignment:ReviewAssignment;classId:string;status:HomeworkStatus;save:(form:FormData)=>Promise<HomeworkResult>;onSaved:(assignment:string,student:string,status:HomeworkStatus)=>void}){
 const [draft,setDraft]=useState(status),id=useId();
 const [result,action,pending]=useActionState(async(_previous:HomeworkResult,form:FormData)=>{
  try{const response=await save(form);if(response.ok)onSaved(assignment.id,student.id,String(form.get('status')) as HomeworkStatus);return response;}catch{return {ok:false,message:'未收到儲存結果。選擇仍保留，請先核對最後紀錄。'};}
 },{ok:false,message:''});
 return <tr><th scope="row"><span>{student.seat} 號</span>{student.name}</th><td><span className={styles.status} data-status={status}>{statusName(status)}</span></td><td><form action={action} className={styles.form} aria-busy={pending} aria-describedby={result.message&&!pending?id:undefined}><input type="hidden" name="classId" value={classId}/><input type="hidden" name="assignmentId" value={assignment.id}/><input type="hidden" name="studentId" value={student.id}/><label><span className={styles.srOnly}>調整 {student.seat} 號 {student.name} 的狀態 </span><select name="status" value={draft} onChange={e=>setDraft(e.target.value as HomeworkStatus)} disabled={pending}>{homeworkStatuses.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><button disabled={pending||draft===status}>{pending?'儲存中…':'儲存'}</button></form>{pending?<p role="status" className={styles.result}>正在儲存…</p>:result.message&&<p id={id} role={result.ok?'status':'alert'} className={`${styles.result} ${result.ok?styles.success:styles.error}`}>{result.message}</p>}</td></tr>;
}
export function HomeworkReview({assignments,students,checks,classId,save,preview=false}:{assignments:ReviewAssignment[];students:ReviewStudent[];checks:ReviewCheck[];classId:string;save:(form:FormData)=>Promise<HomeworkResult>;preview?:boolean}){
 const router=useRouter(),[selected,setSelected]=useState(assignments[0]?.id??''),[query,setQuery]=useState(''),[page,setPage]=useState(1),[saved,setSaved]=useState<Record<string,HomeworkStatus>>({});
 useEffect(()=>setSaved({}),[checks]);
 const item=assignments.find(a=>a.id===selected)??assignments[0],status=(a:string,s:string)=>saved[`${a}:${s}`]??checks.find(c=>c.assignment_id===a&&c.student_id===s)?.status??'missing';
 const onSaved=useCallback((a:string,s:string,value:HomeworkStatus)=>{setSaved(old=>({...old,[`${a}:${s}`]:value}));if(!preview)router.refresh();},[router,preview]);
 if(!item)return <p className={styles.empty}>此繳交日沒有應繳作業。</p>;
 const filtered=students.filter(s=>`${s.seat} ${s.name}`.includes(query.trim())),pages=Math.max(1,Math.ceil(filtered.length/15)),current=Math.min(page,pages),rows=filtered.slice((current-1)*15,current*15),handed=students.filter(s=>isHandedIn(status(item.id,s.id))).length;
 return <section className={styles.panel} aria-labelledby="review-title"><div className={styles.tools}><label>選擇應繳作業<select value={item.id} onChange={e=>{setSelected(e.target.value);setPage(1);}}>{assignments.map(a=><option key={a.id} value={a.id}>{a.title}</option>)}</select></label><label>找學生<input type="search" value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}} placeholder="輸入座號或姓名"/></label></div><div className={styles.heading}><div><h2 id="review-title">{item.title}</h2><p>聯絡簿：{item.contact_day} · 繳交日：{item.due_day}</p></div><strong className={styles.count}>已交 {handed}／{students.length}</strong></div><div className={styles.counts} aria-label="這項作業的全班狀態">{homeworkStatuses.map(s=><span key={s.id}>{s.name} <strong>{students.filter(student=>status(item.id,student.id)===s.id).length}</strong></span>)}</div><p className={styles.hint}>待確認、未訂正完成、已完成均算已交。選好狀態後按儲存；橫向捲動時姓名固定在前。</p>
  {!students.length?<p className={styles.empty}>班級尚無使用中學生。</p>:!rows.length?<p role="status" className={styles.empty}>找不到符合的學生，請調整座號或姓名。</p>:<div className={styles.scroll} role="region" aria-label={`${item.title} 學生檢核表，可橫向捲動`} tabIndex={0}><table className={styles.table}><thead><tr><th scope="col">座號／姓名</th><th scope="col">目前狀態</th><th scope="col">調整與儲存</th></tr></thead><tbody>{rows.map(student=><StudentRow key={`${item.id}:${student.id}`} student={student} assignment={item} classId={classId} status={status(item.id,student.id)} save={save} onSaved={onSaved}/>)}</tbody></table></div>}
  {filtered.length>15&&<nav className={styles.pagination} aria-label="學生分頁"><button disabled={current===1} onClick={()=>setPage(current-1)}>上一頁</button><span>第 {current}／{pages} 頁 · {filtered.length} 位學生</span><button disabled={current===pages} onClick={()=>setPage(current+1)}>下一頁</button></nav>}
 </section>;
}
