'use client';
import React,{useState} from 'react';
import Link from 'next/link';
import {DutyNavigation} from '../../workspace/duty/navigation';
import {DutyPlannerReview,type DutyContext} from '../../workspace/duty/review-planner';
import styles from '../../workspace/duty/review.module.css';
import shared from '../../workspace/workspace.module.css';
export function DutyPreview(){
 const [count,setCount]=useState(9),[failure,setFailure]=useState(false);
 const context:DutyContext={term:{id:'demo-term',name:'示範學期',start_date:'2026-12-07',end_date:'2027-02-05',active:true},starts_on:'2026-12-07',revision:0,jobs:[],students:Array.from({length:count},(_,i)=>({id:`demo-${i+1}`,seat:i+1,name:`示範學生${String(i+1).padStart(2,'0')}`})),overrides:[],history:[]};
 return <div className={shared.root}><div className={styles.preview}><strong>示範，不會儲存</strong><details><summary>測試選項</summary><label>學生人數 <select value={count} onChange={event=>setCount(Number(event.target.value))}>{[0,6,9,15,20,35].map(n=><option key={n} value={n}>{n} 人</option>)}</select></label><span>換人數會重設</span><label><input type="checkbox" checked={failure} onChange={event=>setFailure(event.target.checked)}/>模擬發布失敗</label></details><Link href="/demo/routines">每日任務預覽</Link></div><main className={styles.page}><h1>值日表</h1><DutyNavigation current="schedule" preview/><DutyPlannerReview key={count} classroom="demo" context={context} request="demo" preview simulateFailure={failure}/></main></div>;
}
