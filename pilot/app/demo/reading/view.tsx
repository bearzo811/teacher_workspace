'use client';
import React,{useState} from 'react';
import Link from 'next/link';
import {PreviewRosterSize} from '../roster-size';
import {ReadingSections} from '../../workspace/reading/review';
import styles from '../../workspace/reading/review.module.css';
import shared from '../../workspace/workspace.module.css';
const months=['2026-09-01','2026-10-01','2026-11-01','2026-12-01','2027-01-01'];
const students=Array.from({length:35},(_,i)=>({id:`demo-${i+1}`,seat:i+1,name:`示範學生${String(i+1).padStart(2,'0')}`}));
const checks=students.flatMap((student,i)=>months.flatMap((month,j)=>['newspaper','reflection'].map(kind=>({student_id:student.id,month,kind,status:j<2?'completed':j>2?'not_started':['completed','missing_parent','not_started'][i%3]}))));
export function ReadingPreview({kind='reflection'}:{kind?:'reflection'|'newspaper'}){const [selected]=useState<('newspaper'|'reflection')[]>(kind==='newspaper'?['newspaper']:['newspaper','reflection']);const [failure,setFailure]=useState(false),[rosterSize,setRosterSize]=useState(9);return <div className={shared.root}><div className={styles.preview}><strong>介面預覽・虛構資料，不寫入班級紀錄</strong><PreviewRosterSize value={rosterSize} onChange={setRosterSize}/><label><input type="checkbox" checked={failure} onChange={event=>setFailure(event.target.checked)}/>模擬儲存失敗</label><Link href="/demo/debts">待完成總覽</Link></div><main className={styles.page}><header className={styles.header}><h1>閱讀／讀報</h1><span className={styles.scope}>示範上學期</span></header><ReadingSections kinds={selected} classId="demo-class" termId="demo-term" students={students.slice(0,rosterSize)} months={months} checks={checks} today="2026-12-02" preview simulateFailure={failure}/></main></div>;}
