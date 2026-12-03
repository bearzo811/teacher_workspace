'use client';
import React,{useState,useRef} from 'react';
import {passportWeeks,passportProgress} from '../../../lib/passports';
import type {PassportPlan,PassportCheck} from '../../../lib/learning-debts';
import {savePassportStatus} from './review-action';
import styles from '../reading/review.module.css';
export function PassportReview({classId,plans,students,checks,current,maxWeek=25,writable=true,preview=false,simulateFailure=false}:{classId:string;plans:PassportPlan[];students:{id:string;seat:number;name:string}[];checks:PassportCheck[];current:number|null;maxWeek?:number;writable?:boolean;preview?:boolean;simulateFailure?:boolean}){
 const [selected,setSelected]=useState(plans[0]?.id??''),[overrides,setOverrides]=useState<Record<string,boolean>>({}),[pending,setPending]=useState<Set<string>>(new Set()),[message,setMessage]=useState<{ok:boolean;text:string}|null>(null);
 const locked=useRef(new Set<string>());
 if(!plans.length)return <p>尚未建立使用中的護照，可在「護照設定」新增；沒有此需求的班級不必開啟此模組。</p>;
 if(!students.length)return <p>班級尚無使用中學生。</p>;
 const plan=plans.find(item=>item.id===selected)??plans[0],weeks=passportWeeks(plan.first_week,plan.last_week);
 const key=(planId:string,studentId:string,week:number)=>`${planId}:${studentId}:${week}`;
 const baseCompleted=new Set(checks.filter(check=>check.completed).map(check=>key(check.passport_id,check.student_id,check.week)));
 const merged=students.flatMap(student=>weeks.map(week=>({passport_id:plan.id,student_id:student.id,week,completed:overrides[key(plan.id,student.id,week)]??baseCompleted.has(key(plan.id,student.id,week))})));
 const completedKeys=new Set(merged.filter(check=>check.completed).map(check=>key(check.passport_id,check.student_id,check.week)));
 const progress=passportProgress(plan,students,merged,current,maxWeek);
 async function save(student:{id:string;seat:number;name:string},week:number,completed:boolean){
  const id=key(plan.id,student.id,week);if(locked.current.has(id))return;locked.current.add(id);setPending(old=>new Set(old).add(id));setMessage(null);
  const label=`${student.seat} 號 ${student.name}，${plan.name} W${week}`;
  try{
   const form=new FormData();Object.entries({classId,passportId:plan.id,studentId:student.id,week:String(week),status:completed?'completed':'not_started'}).forEach(([name,value])=>form.set(name,value));
   const result=preview?await new Promise<{ok:boolean;message:string}>(resolve=>setTimeout(()=>resolve(simulateFailure?{ok:false,message:'示範儲存失敗，原狀態保留。'}:{ok:true,message:'已儲存（示範）。'}),350)):await savePassportStatus(form);
   if(result.ok)setOverrides(old=>({...old,[id]:completed}));setMessage({ok:result.ok,text:`${label}：${result.message}`});
  }catch{setMessage({ok:false,text:`${label}：未收到儲存結果，請先核對最新紀錄再重試。`});}
  finally{locked.current.delete(id);setPending(old=>{const next=new Set(old);next.delete(id);return next;});}
 }
 return <><div className={styles.passportToolbar}><div className={styles.tabs} role="group" aria-label="選擇護照">{plans.map(item=><button type="button" key={item.id} aria-pressed={item.id===plan.id} onClick={()=>setSelected(item.id)}>{item.name}{item.archived?'（已停用）':''}</button>)}</div><p className={styles.weekProgress}>{progress.current?<>本週 W{current}：<strong>{progress.current.done}/{progress.current.total}</strong> 已完成 · {progress.current.total?Math.round(progress.current.done/progress.current.total*100):0}%</>:current===null?'今天不在學期期間':'本週未安排此護照'}</p></div>
 <div className={`${styles.scroll} ${styles.passportMatrix}`} role="region" aria-label={`${plan.name}全班完成狀況，學生與完成度欄固定，可橫向捲動`} tabIndex={0}><table className={styles.table}><caption className={styles.screenReader}>空白格為未完成，打勾為已完成。個人完成度依整本護照有效週次計算，含尚未到期週次。</caption><thead><tr><th scope="col" className={`${styles.studentHeader} ${styles.passportName}`}>學生</th><th scope="col" className={styles.passportPercent}>整本完成度</th>{weeks.map(week=><th key={week} scope="col" data-current={week===current} className={styles.passportWeek}>W{week}<small>{week>maxWeek?'超出學期':`${progress.counts.get(week)??0}/${students.length}`}</small>{week===current&&<small>本週</small>}</th>)}</tr></thead><tbody>{students.map(student=>{const personal=progress.students.find(item=>item.id===student.id)!;return <tr key={student.id}><th scope="row" className={`${styles.studentCell} ${styles.passportName}`}><span className={styles.seat}>{student.seat}</span>{student.name}</th><td className={styles.passportPercent}><strong>{personal.percent}%</strong><small>{personal.done}/{personal.total} 週</small><progress max={personal.total||1} value={personal.done} aria-label={`${student.name}整本完成度`} /></td>{weeks.map(week=>{const id=key(plan.id,student.id,week),completed=completedKeys.has(id),busy=pending.has(id);const label=`${student.seat} 號 ${student.name}，${plan.name} W${week}，${completed?'已完成，取消完成':'未完成，標記完成'}`;return <td key={week} className={styles.passportWeek}>{!writable||plan.archived?<span className={styles.passportCheck} data-completed={completed} aria-label={`${student.seat} 號 ${student.name}，${plan.name} W${week}，${completed?'已完成':'未完成'}（唯讀）`}>{completed?'✓':''}</span>:<button type="button" role="checkbox" aria-checked={completed} aria-label={label} aria-busy={busy} className={styles.passportCheck} data-completed={completed} disabled={busy||week>maxWeek&&!completed} onClick={()=>save(student,week,!completed)}>{busy?'…':completed?'✓':''}</button>}</td>;})}</tr>;})}</tbody></table></div>
 {message&&<p className={message.ok?styles.screenReader:styles.message} role={message.ok?'status':'alert'}>{message.text}</p>}</>;
}
