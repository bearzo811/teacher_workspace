'use client';
import React,{useState,useTransition} from 'react';
import {useRouter,useSearchParams} from 'next/navigation';
import {validAttendanceDay} from '../../../lib/attendance';
import styles from './review.module.css';
export function RoutineDatePicker({day,path='/workspace/life-tasks'}:{day:string;path?:string}){
 const router=useRouter(),params=useSearchParams(),[value,setValue]=useState(day),[pending,startTransition]=useTransition();
 return <div className={styles.dateForm}><label>日期 <input type="date" value={value} min="2000-01-01" max="2100-12-31" required disabled={pending} onChange={event=>{const next=event.currentTarget.value;setValue(next);if(validAttendanceDay(next)&&next!==day)startTransition(()=>router.push(`${path}?day=${next}${params.get('manage')==='1'?'&manage=1':''}${params.get('item')?'&item='+encodeURIComponent(params.get('item')!):''}`));}}/></label><span role="status">{pending?'載入中…':''}</span></div>;
}
