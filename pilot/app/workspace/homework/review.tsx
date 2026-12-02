'use client';
import React,{useCallback,useEffect,useId,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {homeworkStatuses,isHandedIn,type HomeworkStatus} from '../../../lib/homework';
import type {HomeworkResult} from './review-action';
import styles from './review.module.css';
export type ReviewAssignment={id:string;title:string;contact_day:string;due_day:string};
export type ReviewStudent={id:string;seat:number;name:string};
export type ReviewCheck={assignment_id:string;student_id:string;status:HomeworkStatus};
const shortName=(status:HomeworkStatus)=>status==='correction'?'未訂正':homeworkStatuses.find(s=>s.id===status)!.name;
function StatusCell({student,assignment,classId,status,save,onSaved}:{student:ReviewStudent;assignment:ReviewAssignment;classId:string;status:HomeworkStatus;save:(form:FormData)=>Promise<HomeworkResult>;onSaved:(assignment:string,student:string,status:HomeworkStatus)=>void}){
 const [pending,setPending]=useState<HomeworkStatus|null>(null),[result,setResult]=useState<HomeworkResult|null>(null),busy=useRef(false),id=useId();
 async function choose(next:HomeworkStatus){
  if(busy.current||next===status)return;
  busy.current=true;setPending(next);setResult(null);
  const form=new FormData();form.set('classId',classId);form.set('assignmentId',assignment.id);form.set('studentId',student.id);form.set('status',next);
  try{const response=await save(form);setResult(response);if(response.ok)onSaved(assignment.id,student.id,next);}catch{setResult({ok:false,message:'未收到儲存結果。請先核對最後紀錄，再重試。'});}finally{busy.current=false;setPending(null);}
 }
 return <td><div role="group" aria-label={`${student.seat} 號 ${student.name}，${assignment.title}`} aria-busy={pending!==null} aria-describedby={result&&!result.ok?id:undefined} className={styles.buttons}>{homeworkStatuses.map(option=><button key={option.id} type="button" aria-pressed={status===option.id} aria-disabled={pending!==null||status===option.id} data-status={option.id} onClick={()=>void choose(option.id)} aria-label={`${option.name}${status===option.id?'，目前狀態':''}`}>{status===option.id&&<span aria-hidden="true">✓ </span>}{shortName(option.id)}</button>)}</div>{pending?<p className={styles.cellMessage} role="status">正在儲存：{shortName(pending)}…</p>:result&&!result.ok?<p id={id} className={styles.error} role="alert">{result.message} 可重新點選狀態。</p>:result?.ok?<span className={styles.saved} role="status">已儲存</span>:null}</td>;
}
export function HomeworkReview({assignments,students,checks,classId,save,preview=false}:{assignments:ReviewAssignment[];students:ReviewStudent[];checks:ReviewCheck[];classId:string;save:(form:FormData)=>Promise<HomeworkResult>;preview?:boolean}){
 const router=useRouter(),[query,setQuery]=useState(''),[saved,setSaved]=useState<Record<string,HomeworkStatus>>({});
 useEffect(()=>setSaved({}),[checks]);
 const lookup=new Map(checks.map(c=>[`${c.assignment_id}:${c.student_id}`,c.status])),status=(a:string,s:string)=>saved[`${a}:${s}`]??lookup.get(`${a}:${s}`)??'missing';
 const onSaved=useCallback((a:string,s:string,value:HomeworkStatus)=>{setSaved(old=>({...old,[`${a}:${s}`]:value}));if(!preview)router.refresh();},[router,preview]);
 const filtered=students.filter(s=>`${s.seat} ${s.name}`.includes(query.trim()));
 if(!assignments.length)return <p className={styles.empty}>此繳交日沒有應繳作業。</p>;
 return <section className={styles.panel} aria-labelledby="review-title"><div className={styles.toolbar}><div><h2 id="review-title">今日應繳作業表</h2><p>直接點狀態即儲存；勾選標示目前已儲存的狀態。</p></div><label>找學生<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="座號或姓名"/></label></div><p id="matrix-help" className={styles.hint}>待確認、未訂正、已完成都算已交。所有作業集中顯示，表頭與姓名固定；內容較多時可在表內捲動。</p>
  {!students.length?<p className={styles.empty}>班級尚無使用中學生。</p>:!filtered.length?<p role="status" className={styles.empty}>找不到符合的學生，請調整座號或姓名。</p>:<div className={styles.scroll} role="region" aria-label="全班作業狀態矩陣，可上下與左右捲動" aria-describedby="matrix-help" tabIndex={0}><table className={styles.table}><caption className={styles.srOnly}>全班 {students.length} 位學生，共 {assignments.length} 項應繳作業；目前顯示 {filtered.length} 位學生。</caption><thead><tr><th scope="col">座號／姓名</th>{assignments.map(item=><th key={item.id} scope="col"><strong>{item.title}</strong><span className={styles.dates}>聯絡簿 {item.contact_day} · 應繳 {item.due_day}</span><span className={styles.handed}>已交 {students.filter(s=>isHandedIn(status(item.id,s.id))).length}／{students.length}</span></th>)}</tr></thead><tbody>{filtered.map(student=><tr key={student.id}><th scope="row"><span>{student.seat} 號</span>{student.name}</th>{assignments.map(item=><StatusCell key={item.id} student={student} assignment={item} classId={classId} status={status(item.id,student.id)} save={save} onSaved={onSaved}/>)}</tr>)}</tbody></table></div>}
 </section>;
}
