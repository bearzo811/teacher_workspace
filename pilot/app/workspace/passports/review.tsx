'use client';
import React from 'react';
import {passportWeeks,passportStatus} from '../../../lib/passports';
import type {PassportPlan,PassportCheck} from '../../../lib/learning-debts';
import {readingStatuses} from '../../../lib/reading';
import {LearningStatusCell,type StatusSaveResult} from '../learning-status-cell';
import {savePassportStatus} from './review-action';
import styles from '../reading/review.module.css';
export function PassportReview({classId,plans,students,checks,current,maxWeek=25,writable=true,preview=false,simulateFailure=false}:{classId:string;plans:PassportPlan[];students:{id:string;seat:number;name:string}[];checks:PassportCheck[];current:number|null;maxWeek?:number;writable?:boolean;preview?:boolean;simulateFailure?:boolean}){
 if(!plans.length)return <p>尚未建立使用中的護照，可在「護照設定」新增；沒有此需求的班級不必開啟此模組。</p>;
 if(!students.length)return <p>班級尚無使用中學生。</p>;
 const groups=plans.map(plan=>({plan,weeks:passportWeeks(plan.first_week,plan.last_week)}));
 return <div className={styles.scroll} role="region" aria-label="護照檢核矩陣，可橫向捲動，學生欄固定" tabIndex={0}><table className={styles.table}><caption className={styles.screenReader}>依護照與週次分組，點選狀態可選擇未完成、缺家長、已完成。</caption><colgroup span={1}/>{groups.map(({plan,weeks})=><colgroup key={plan.id} span={weeks.length}/>)}<thead><tr><th rowSpan={2} scope="col" className={styles.studentHeader}>學生</th>{groups.map(({plan,weeks})=><th key={plan.id} scope="colgroup" colSpan={weeks.length} className={styles.groupHeading}>{plan.name}{plan.archived?'（已停用）':''}</th>)}</tr><tr>{groups.flatMap(({plan,weeks})=>weeks.map((week,index)=><th key={`${plan.id}:${week}`} scope="col" className={index===0?styles.groupStart:undefined} data-current={week===current}>W{week}{week===current&&<small>本週</small>}{week>maxWeek&&<small>超出學期</small>}</th>))}</tr></thead><tbody>{students.map(student=><tr key={student.id}><th scope="row" className={styles.studentCell}><span className={styles.seat}>{student.seat}</span>{student.name}</th>{groups.flatMap(({plan,weeks})=>weeks.map((week,index)=>{
 const initial=passportStatus(checks.find(check=>check.passport_id===plan.id&&check.student_id===student.id&&check.week===week));
 async function save(status:string){if(preview)return new Promise<StatusSaveResult>(resolve=>setTimeout(()=>resolve(simulateFailure?{ok:false,message:'示範儲存失敗，原狀態保留。'}:{ok:true,message:'已儲存（示範）。'}),350));const form=new FormData();Object.entries({classId,passportId:plan.id,studentId:student.id,week:String(week),status}).forEach(([key,value])=>form.set(key,value));return savePassportStatus(form);}
 return <td key={`${plan.id}:${week}`} className={index===0?styles.groupStart:undefined}>{!writable||plan.archived?<span className={styles.readOnly}>{readingStatuses.find(state=>state.id===initial)?.name}</span>:<LearningStatusCell initial={initial} disabledStatuses={week>maxWeek?['completed']:[]} label={`${student.seat} 號 ${student.name}，${plan.name} 第 ${week} 週`} onSave={save}/>}</td>;
 }))}</tr>)}</tbody></table></div>;
}
