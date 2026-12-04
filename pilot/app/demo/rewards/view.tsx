'use client';
import React,{useState} from 'react';
import {LedgerReview} from '../../workspace/rewards/review';
import styles from '../../workspace/rewards/review.module.css';
const students=Array.from({length:9},(_,i)=>({id:`student-${i+1}`,seat:i+1,name:`示範學生${String(i+1).padStart(2,'0')}`,coins:i===0?5:i*10,xp:i*30}));
const entries={'student-1':[{id:'entry',coin_delta:5,xp_delta:0,reason:'示範獎勵',created_at:'2026-12-04T00:00:00Z'}]};
export function LedgerDemo(){const [failure,setFailure]=useState(false),[reset,setReset]=useState(0);return <><div className={styles.preview}><strong>示範，不會儲存</strong><details><summary>測試選項</summary><label><input type="checkbox" checked={failure} onChange={event=>setFailure(event.target.checked)}/>模擬失敗</label><button type="button" onClick={()=>setReset(value=>value+1)}>重設</button></details></div><LedgerReview key={reset} classId="demo" students={students} baseXp={100} preview previewEntries={entries} simulateFailure={failure}/></>;}
