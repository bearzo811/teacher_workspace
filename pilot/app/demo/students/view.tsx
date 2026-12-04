'use client';
import React,{useState} from 'react';
import {RosterReview} from '../../workspace/students/review';
import styles from '../../workspace/students/review.module.css';
const students=[...Array.from({length:9},(_,i)=>({id:`student-${i+1}`,seat:i+1,name:`示範學生${String(i+1).padStart(2,'0')}`,deleted_at:null})),{id:'removed',seat:1,name:'已移除的示範學生',deleted_at:'2026-12-01'}];
export function RosterDemo(){const [failure,setFailure]=useState(false),[reset,setReset]=useState(0);return <><div className={styles.preview}><strong>示範，不會儲存</strong><details><summary>測試選項</summary><label><input type="checkbox" checked={failure} onChange={event=>setFailure(event.target.checked)}/>模擬儲存失敗</label><button type="button" onClick={()=>setReset(value=>value+1)}>重設</button></details></div><main className={styles.page}><RosterReview key={reset} classId="demo" students={students} managementReady heading="h1" preview simulateFailure={failure}/></main></>;}
