'use client';
import React,{useState} from 'react';
import Link from 'next/link';
import {PassportReview} from '../../workspace/passports/review';
import styles from '../../workspace/reading/review.module.css';
import shared from '../../workspace/workspace.module.css';
const students=Array.from({length:30},(_,i)=>({id:`demo-${i+1}`,seat:i+1,name:`示範學生${String(i+1).padStart(2,'0')}`}));
const plans=[{id:'chinese',name:'國語護照',first_week:3,last_week:16,archived:false},{id:'english',name:'英語護照',first_week:3,last_week:16,archived:false}];
const checks=students.flatMap((student,i)=>plans.flatMap(plan=>Array.from({length:14},(_,j)=>({passport_id:plan.id,student_id:student.id,week:j+3,completed:j<5||(i+j)%3===0,missing_parent:j>=5&&(i+j)%3===1}))));
export function PassportPreview(){const [large,setLarge]=useState(false),[failure,setFailure]=useState(false),[english,setEnglish]=useState(true);return <div className={shared.root}><div className={styles.preview}><strong>介面預覽・虛構資料，不寫入班級紀錄或發扣金幣</strong><label><input type="checkbox" checked={large} onChange={event=>setLarge(event.target.checked)}/>30 人測試</label><label><input type="checkbox" checked={failure} onChange={event=>setFailure(event.target.checked)}/>模擬儲存失敗</label><label><input type="checkbox" checked={english} onChange={event=>setEnglish(event.target.checked)}/>顯示英語護照</label><Link href="/demo/reading">閱讀／讀報預覽</Link></div><main className={styles.page}><header className={styles.header}><h1>護照</h1><span className={styles.scope}>示範上學期 · 第 8 週</span></header><PassportReview classId="demo" plans={english?plans:plans.slice(0,1)} students={large?students:students.slice(0,9)} checks={checks} current={8} preview simulateFailure={failure}/><details className={styles.help}><summary>狀態說明</summary><p>點狀態後選擇未完成、缺家長、已完成。此頁只操作虛構紀錄，不發扣金幣。護照為選用功能，名稱與週次可依學校設定。</p></details></main></div>;}
