'use client';
import React,{useState,useRef} from 'react';
import {attendanceSummary} from '../../../lib/attendance';
import {saveAttendanceInline,type AttendanceResult} from './review-action';
import styles from './review.module.css';
export type AttendanceRecord={student_id:string;absent:boolean};
export function AttendanceReview({classId,day,students,records,preview=false,simulateFailure=false,onPreviewSave}:{classId:string;day:string;students:{id:string;seat:number;name:string}[];records:AttendanceRecord[];preview?:boolean;simulateFailure?:boolean;onPreviewSave?:(student:string,absent:boolean)=>void}){
 const [overrides,setOverrides]=useState<Record<string,boolean>>({}),[pending,setPending]=useState<Set<string>>(new Set()),[results,setResults]=useState<Record<string,AttendanceResult>>({});const locked=useRef(new Set<string>());
 const states=new Map(records.map(record=>[record.student_id,record.absent]));Object.entries(overrides).forEach(([id,absent])=>states.set(id,absent));
 const summary=attendanceSummary(students,[...states].map(([student_id,absent])=>({student_id,absent})));
 async function save(student:{id:string;seat:number;name:string},absent:boolean){
  if(locked.current.has(student.id)||(states.get(student.id)??false)===absent)return;locked.current.add(student.id);setPending(old=>new Set(old).add(student.id));setResults(old=>{const next={...old};delete next[student.id];return next;});
  try{const form=new FormData();Object.entries({classId,studentId:student.id,day,state:absent?'absent':'present'}).forEach(([key,value])=>form.set(key,value));const result=preview?await new Promise<AttendanceResult>(resolve=>setTimeout(()=>resolve(simulateFailure?{ok:false,message:'示範儲存失敗，原狀態保留。'}:{ok:true,message:'出缺席已儲存（示範）。'}),350)):await saveAttendanceInline(form);
   if(result.ok){setOverrides(old=>({...old,[student.id]:absent}));onPreviewSave?.(student.id,absent);}setResults(old=>({...old,[student.id]:result}));
  }catch{setResults(old=>({...old,[student.id]:{ok:false,message:'未收到結果，請先核對最新紀錄再重試。'}}));}finally{locked.current.delete(student.id);setPending(old=>{const next=new Set(old);next.delete(student.id);return next;});}
 }
 if(!students.length)return <p>尚無使用中學生，請先建立名冊。</p>;
 return <><div className={styles.summary} role="group" aria-label="所選日期出缺席摘要"><span>出席 <strong>{summary.present}</strong></span><span>請假 <strong>{summary.absent}</strong></span></div><p className={styles.absent}>{summary.absentStudents.length?`請假：${summary.absentStudents.map(student=>`${student.seat} 號 ${student.name}`).join('、')}`:'目前沒有請假學生。'}</p><div className={styles.scroll}><table className={styles.table}><caption className={styles.screenReader}>{day} 全班出缺席；預設全班出席，請假學生另行標記。</caption><thead><tr><th scope="col">學生</th><th scope="col">出缺席</th></tr></thead><tbody>{students.map(student=>{const state=states.get(student.id)??false,busy=pending.has(student.id),result=results[student.id];return <tr key={student.id}><th scope="row"><span className={styles.seat}>{student.seat}</span>{student.name}</th><td><div className={styles.choices} role="group" aria-label={`${day} ${student.seat} 號 ${student.name} 出缺席`} aria-busy={busy}>{([{id:'present',name:'出席',absent:false},{id:'absent',name:'請假',absent:true}] as const).map(option=><button type="button" key={option.id} data-state={option.id} aria-pressed={state===option.absent} disabled={busy} onClick={()=>save(student,option.absent)}>{state===option.absent?'✓ ':''}{option.name}</button>)}<span className={styles.note} role={busy?'status':undefined}>{busy?'儲存中…':''}</span></div>{result&&<p className={result.ok?styles.screenReader:styles.error} role={result.ok?'status':'alert'}>{`${day} ${student.seat} 號 ${student.name}：${result.message}`}</p>}</td></tr>;})}</tbody></table></div></>;
}
