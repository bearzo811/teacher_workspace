'use client';
import React,{useRef,useState} from 'react';
import {MatrixScroll} from '../homework/matrix-scroll';
import {routineTasks,routineProgress,type RoutineStudent,type RoutineCheck} from '../../../lib/routines';
import {saveRoutineInline,type RoutineResult} from './review-action';
import styles from './review.module.css';
import {returnTasks} from '../../../lib/return-days';
export function RoutineReview({classId,termId,day,students,records,absences,contactReady,taskFilter,returnDay=false,preview=false,simulateFailure=false,onPreviewSave}:{classId:string;termId:string;day:string;students:RoutineStudent[];records:RoutineCheck[];absences:{student_id:string;absent:boolean}[];contactReady:boolean;taskFilter?:string;returnDay?:boolean;preview?:boolean;simulateFailure?:boolean;onPreviewSave?:(record:RoutineCheck)=>void}){
 const [overrides,setOverrides]=useState<Record<string,RoutineCheck>>({}),[pending,setPending]=useState<Set<string>>(new Set()),[results,setResults]=useState<Record<string,RoutineResult>>({});const locked=useRef(new Set<string>());
 const tasks=(returnDay?returnTasks:routineTasks).filter(t=>!taskFilter||taskFilter==='daily'||t.id===taskFilter);
 const states=new Map(records.map(record=>[`${record.student_id}:${record.task_key}`,record]));Object.entries(overrides).forEach(([key,record])=>states.set(key,record));
 const current=[...states.values()],absent=new Set(absences.filter(record=>record.absent).map(record=>record.student_id));
 async function save(student:RoutineStudent,task:{id:string;name:string},completed:boolean){
  const key=`${student.id}:${task.id}`;if(locked.current.has(key)||absent.has(student.id)||(!completed&&task.id==='contact_book_copied'&&!contactReady))return;
  locked.current.add(key);setPending(old=>new Set(old).add(key));setResults(old=>{const next={...old};delete next[key];return next;});
  try{const form=new FormData();Object.entries({mode:returnDay?'return':'routine',classId,termId,studentId:student.id,day,task:task.id,state:String(!completed)}).forEach(([name,value])=>form.set(name,value));
   const result=preview?await new Promise<RoutineResult>(resolve=>setTimeout(()=>resolve(simulateFailure?{ok:false,message:'示範儲存失敗，原狀態保留。'}:{ok:true,message:'已儲存（示範）。'}),350)):await saveRoutineInline(form);
   if(result.ok){const record={student_id:student.id,task_key:task.id,completed:!completed};setOverrides(old=>({...old,[key]:record}));onPreviewSave?.(record);}setResults(old=>({...old,[key]:result}));
  }catch{setResults(old=>({...old,[key]:{ok:false,message:'未收到結果，請先核對最新紀錄再重試。'}}));}finally{locked.current.delete(key);setPending(old=>{const next=new Set(old);next.delete(key);return next;});}
 }
 if(!students.length)return <p>尚無使用中學生，請先建立名冊。</p>;
 return <>{!returnDay&&!contactReady&&tasks.some(t=>t.id==='contact_book_copied')&&<p className={styles.notice}>當日聯絡簿尚未建立，暫不能新增抄寫完成；既有紀錄仍可取消。</p>}<MatrixScroll completion={false} label="每日任務" regionLabel="全班每日任務表，可橫向捲動" scrollClassName={styles.scroll}><table className={styles.table}><caption className={styles.screenReader}>{day} 每日任務；請假學生不計入統計，原完成紀錄保留。</caption><thead><tr><th scope="col">學生</th>{tasks.map(task=>{const progress=routineProgress(students,current,absences,task.id);return <th key={task.id} scope="col">{task.name}<span className={styles.count}>{progress.completed}／{progress.total}</span></th>;})}</tr></thead><tbody>{students.map(student=><tr key={student.id}><th scope="row"><span className={styles.seat}>{student.seat}</span>{student.name}{absent.has(student.id)&&<span className={styles.absent}>請假</span>}</th>{tasks.map(task=>{const key=`${student.id}:${task.id}`,completed=states.get(key)?.completed??false,busy=pending.has(key),result=results[key],away=absent.has(student.id),blocked=!completed&&task.id==='contact_book_copied'&&!contactReady;return <td key={task.id}>{away?<span className={styles.muted}>{completed?'已完成（保留）':'—'}</span>:<button type="button" className={styles.check} aria-pressed={completed} aria-label={`${day} ${student.seat} 號 ${student.name} ${task.name}：${completed?'已完成，點選取消':'未完成，點選完成'}`} aria-busy={busy} disabled={busy||blocked} onClick={()=>save(student,task,completed)}>{busy?'儲存中…':blocked?'未開放':completed?'✓ 已完成':'未完成'}</button>}{result&&<p className={result.ok?styles.screenReader:styles.error} role={result.ok?'status':'alert'}>{`${day} ${student.seat} 號 ${student.name} ${task.name}：${result.message}`}</p>}</td>;})}</tr>)}</tbody></table></MatrixScroll></>;
}
