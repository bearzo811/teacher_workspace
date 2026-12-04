'use client';
import React,{useState} from 'react';
import {CalendarReview} from '../../workspace/calendar/review';
import styles from '../../workspace/calendar/review.module.css';
const terms=[{id:'term',name:'115 學年度上學期',start_date:'2026-08-31',end_date:'2027-01-20',active:true}];
const events=[{id:'sports',title:'校慶運動會',day:'2026-12-12',note:'記得帶水壺。',countdown:true,archived:false},{id:'trip',title:'戶外教育',day:'2027-01-08',note:'',countdown:true,archived:false},{id:'today',title:'班級活動',day:'2026-12-04',note:'',countdown:false,archived:false},{id:'old',title:'已取消的活動',day:'2026-12-10',note:'',countdown:false,archived:true}];
export function CalendarDemo(){const [failure,setFailure]=useState(false),[reset,setReset]=useState(0);return <><div className={styles.preview}><strong>示範，不會儲存</strong><details><summary>測試選項</summary><label><input type="checkbox" checked={failure} onChange={event=>setFailure(event.target.checked)}/>模擬儲存失敗</label><button type="button" onClick={()=>setReset(value=>value+1)}>重設</button></details></div><CalendarReview key={reset} classId="demo" terms={terms} selectedId="term" month="2026-12" days={[{day:'2026-12-25',is_school_day:false,note:'放假'}]} events={events} today="2026-12-04" preview simulateFailure={failure}/></>;}
