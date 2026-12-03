'use client';
import React,{useState,useTransition} from 'react';
import {useRouter} from 'next/navigation';
import {validAttendanceDay} from '../../../lib/attendance';
import styles from './review.module.css';
export function AttendanceDatePicker({day}:{day:string}){
 const router=useRouter(),[value,setValue]=useState(day),[pending,startTransition]=useTransition();
 return <div className={styles.dateForm}><label>日期 <input type="date" name="day" value={value} min="2000-01-01" max="2100-12-31" required disabled={pending} onChange={event=>{const next=event.currentTarget.value;setValue(next);if(validAttendanceDay(next)&&next!==day)startTransition(()=>router.push(`/workspace/attendance?day=${next}`));}}/></label><span className={styles.note} role="status">{pending?'載入中…':''}</span></div>;
}
