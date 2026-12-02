'use client';
import React,{useCallback,useEffect,useId,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {homeworkStatuses,isHandedIn,type HomeworkStatus} from '../../../lib/homework';
import type {HomeworkResult} from './review-action';
import styles from './review.module.css';
export type ReviewAssignment={id:string;title:string;contact_day:string;due_day:string;workbook?:string};
export type ReviewStudent={id:string;seat:number;name:string};
export type ReviewCheck={assignment_id:string;student_id:string;status:HomeworkStatus};
const shortName=(status:HomeworkStatus)=>status==='correction'?'未訂正':homeworkStatuses.find(s=>s.id===status)!.name;
const bookName=(assignment:ReviewAssignment)=>assignment.workbook??assignment.title.split(' ')[0];
function StatusCell({student,assignment,classId,status,save,onSaved,quick,open,setOpen}:{student:ReviewStudent;assignment:ReviewAssignment;classId:string;status:HomeworkStatus;save:(form:FormData)=>Promise<HomeworkResult>;onSaved:(assignment:string,student:string,status:HomeworkStatus)=>void;quick:HomeworkStatus|null;open:boolean;setOpen:(open:boolean)=>void}){
 const [pending,setPending]=useState<HomeworkStatus|null>(null),[result,setResult]=useState<HomeworkResult|null>(null),busy=useRef(false),id=useId(),detail=useRef<HTMLDetailsElement>(null),trigger=useRef<HTMLElement|null>(null);
 useEffect(()=>{if(!open)return;const close=(event:PointerEvent)=>{if(!detail.current?.contains(event.target as Node))setOpen(false);};document.addEventListener('pointerdown',close);return()=>document.removeEventListener('pointerdown',close);},[open,setOpen]);
 async function choose(next:HomeworkStatus){
  if(busy.current)return;
  if(next===status){setOpen(false);trigger.current?.focus();return;}
  busy.current=true;setPending(next);setResult(null);
  const form=new FormData();form.set('classId',classId);form.set('assignmentId',assignment.id);form.set('studentId',student.id);form.set('status',next);
  try{const response=await save(form);setResult(response);if(response.ok){const focusInside=detail.current?.contains(document.activeElement);onSaved(assignment.id,student.id,next);setOpen(false);if(focusInside)requestAnimationFrame(()=>trigger.current?.focus());}}catch{setResult({ok:false,message:'未收到儲存結果，請先核對最後紀錄，再重試。'});}finally{busy.current=false;setPending(null);}
 }
 const label=`${student.seat} 號 ${student.name}，${assignment.title}，目前${shortName(status)}`;
 const text=pending?'儲存中…':`${status==='completed'?'✓ ':''}${shortName(status)}`;
 return <td aria-busy={pending!==null}>{quick!==null?<button ref={node=>{trigger.current=node;}} type="button" className={styles.cellTrigger} data-status={status} aria-disabled={pending!==null||status===quick} aria-label={`${label}；點按標記${shortName(quick)}`} onClick={()=>void choose(quick)}>{text}</button>:<details ref={detail} open={open} className={styles.editor} onToggle={event=>{if(event.currentTarget.open!==open)setOpen(event.currentTarget.open);}} onKeyDown={event=>{if(event.key==='Escape'&&open){event.preventDefault();setOpen(false);trigger.current?.focus();}}}><summary ref={node=>{trigger.current=node;}} className={styles.cellTrigger} data-status={status} aria-label={`${label}，展開修改`} aria-controls={open?id:undefined}>{text}<span aria-hidden="true" className={styles.chevron}>⌄</span></summary>{open&&<div id={id} role="group" aria-label={`${student.name} 的作業狀態`} className={styles.choices}>{homeworkStatuses.map(option=><button key={option.id} type="button" aria-pressed={status===option.id} aria-disabled={pending!==null} onClick={()=>void choose(option.id)}>{status===option.id?'✓ ':''}{shortName(option.id)}</button>)}</div>}</details>}{pending&&<span className={styles.srOnly} role="status">正在儲存：{shortName(pending)}</span>}{!pending&&result&&!result.ok?<p className={styles.error} role="alert">{result.message}</p>:result?.ok?<span className={styles.srOnly} role="status">已儲存為{shortName(status)}</span>:null}</td>;
}
export function HomeworkReview({assignments,students,checks,classId,save,preview=false}:{assignments:ReviewAssignment[];students:ReviewStudent[];checks:ReviewCheck[];classId:string;save:(form:FormData)=>Promise<HomeworkResult>;preview?:boolean}){
 const router=useRouter(),[query,setQuery]=useState(''),[book,setBook]=useState(''),[quick,setQuick]=useState<HomeworkStatus|null>(null),[openCell,setOpenCell]=useState<string|null>(null),[saved,setSaved]=useState<Record<string,HomeworkStatus>>({}),radioName=useId();
 useEffect(()=>setSaved({}),[checks]);
 const lookup=new Map(checks.map(c=>[`${c.assignment_id}:${c.student_id}`,c.status])),status=(a:string,s:string)=>saved[`${a}:${s}`]??lookup.get(`${a}:${s}`)??'missing';
 const onSaved=useCallback((a:string,s:string,value:HomeworkStatus)=>{setSaved(old=>({...old,[`${a}:${s}`]:value}));if(!preview)router.refresh();},[router,preview]);
 const filtered=students.filter(s=>`${s.seat} ${s.name}`.includes(query.trim())),books=[...new Set(assignments.map(bookName))],visible=assignments.filter(a=>!books.includes(book)||bookName(a)===book);
 if(!assignments.length)return <p className={styles.empty}>此繳交日沒有應繳作業。</p>;
 return <section className={styles.panel} aria-labelledby="review-title"><div className={styles.toolbar}><h2 id="review-title">今日應繳作業表</h2><div className={styles.filters}><label>簿本<select value={books.includes(book)?book:''} onChange={e=>{setBook(e.target.value);setOpenCell(null);}}><option value="">全部簿本（{assignments.length} 項）</option>{books.map(name=><option key={name} value={name}>{name}</option>)}</select></label><label>找學生<input type="search" value={query} onChange={e=>{setQuery(e.target.value);setOpenCell(null);}} placeholder="座號或姓名"/></label><button type="button" aria-pressed={quick!==null} onClick={()=>{setQuick(quick===null?'completed':null);setOpenCell(null);}}>{quick===null?'快速檢核':'結束快速檢核'}</button></div></div>
  {quick!==null?<fieldset className={styles.quick}><legend>快速檢核：點格子即標記「{shortName(quick)}」</legend>{homeworkStatuses.map(option=><label key={option.id}><input type="radio" name={radioName} checked={quick===option.id} onChange={()=>setQuick(option.id)}/>{shortName(option.id)}</label>)}</fieldset>:<p id="matrix-help" className={styles.hint}>點狀態再選擇修改；連續批改可開啟「快速檢核」。</p>}
  {!students.length?<p className={styles.empty}>班級尚無使用中學生。</p>:!filtered.length?<p role="status" className={styles.empty}>找不到符合的學生，請調整座號或姓名。</p>:<div className={styles.scroll} role="region" aria-label="全班作業狀態矩陣，可上下與左右捲動" tabIndex={0}><table className={styles.table}><caption className={styles.srOnly}>全班 {students.length} 位學生，目前顯示 {filtered.length} 位、{visible.length} 項作業。待確認、未訂正、已完成均算已交。</caption><thead><tr><th scope="col">座號／姓名</th>{visible.map(item=><th key={item.id} scope="col"><strong>{item.title}</strong><span className={styles.handed}>已交 {students.filter(s=>isHandedIn(status(item.id,s.id))).length}／{students.length}</span></th>)}</tr></thead><tbody>{filtered.map(student=><tr key={student.id}><th scope="row"><span>{student.seat} 號</span>{student.name}</th>{visible.map(item=>{const key=`${item.id}:${student.id}`;return <StatusCell key={item.id} student={student} assignment={item} classId={classId} status={status(item.id,student.id)} save={save} onSaved={onSaved} quick={quick} open={openCell===key} setOpen={value=>setOpenCell(current=>value?key:current===key?null:current)}/>;})}</tr>)}</tbody></table></div>}
 </section>;
}
