'use client';
import React,{useState} from 'react';
import Link from 'next/link';
import {ReadingReview} from '../../workspace/reading/review';
import styles from '../../workspace/reading/review.module.css';
import shared from '../../workspace/workspace.module.css';
const months=['2026-09-01','2026-10-01','2026-11-01','2026-12-01','2027-01-01'];
const students=Array.from({length:30},(_,i)=>({id:`demo-${i+1}`,seat:i+1,name:`示範學生${String(i+1).padStart(2,'0')}`}));
const checks=students.flatMap((student,i)=>months.flatMap((month,j)=>['newspaper','reflection'].map(kind=>({student_id:student.id,month,kind,status:j<2?'completed':j>2?'not_started':['completed','missing_parent','not_started'][i%3]}))));
export function ReadingPreview({kind='reflection'}:{kind?:'reflection'|'newspaper'}){const [failure,setFailure]=useState(false),[large,setLarge]=useState(false);return <div className={shared.root}><div className={styles.preview}><strong>介面預覽・虛構資料，不寫入班級紀錄</strong><label><input type="checkbox" checked={large} onChange={event=>setLarge(event.target.checked)}/>30 人測試</label><label><input type="checkbox" checked={failure} onChange={event=>setFailure(event.target.checked)}/>模擬儲存失敗</label><Link href={kind==='newspaper'?'/demo/reading':'/demo/newspaper'}>{kind==='newspaper'?'閱讀心得預覽':'讀報預覽'}</Link><Link href="/demo/debts">待完成總覽</Link></div><main className={styles.page}><header className={styles.header}><h1>{kind==='newspaper'?'讀報':'閱讀心得'}</h1><span className={styles.scope}>示範上學期</span></header><ReadingReview kind={kind} classId="demo-class" termId="demo-term" students={large?students:students.slice(0,9)} months={months} checks={checks} today="2026-12-02" preview simulateFailure={failure}/><details className={styles.help}><summary>如何檢核</summary><p>點選目前狀態後，直接選擇新狀態。儲存中會停用該格，失敗保留原狀態。當月尚未結束不算逾期。</p></details></main></div>;}
