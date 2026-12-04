'use client';
import React,{useState,useTransition} from 'react';
import {useRouter} from 'next/navigation';
import {validDate} from '../../../lib/calendar';
import styles from './page.module.css';
export function HomeworkDate({day}:{day:string}){
 const router=useRouter(),[value,setValue]=useState(day),[pending,startTransition]=useTransition();
 return <div className={styles.dateForm}><label>繳交日 <input type="date" value={value} min="2000-01-01" max="2100-12-31" disabled={pending} onChange={e=>{const next=e.currentTarget.value;setValue(next);if(validDate(next)&&next>='2000-01-01'&&next<='2100-12-31'&&next!==day)startTransition(()=>router.push(`/workspace/homework?day=${next}`));}}/></label><span role="status">{pending?'載入中…':''}</span></div>;
}
export function WorkbookSelect({books,selected}:{books:{id:string;name:string;subject:string}[];selected:string}){
 const router=useRouter(),[pending,startTransition]=useTransition();
 return <div className={styles.dateForm}><label>簿本 <select value={selected} disabled={pending} onChange={e=>{const id=e.currentTarget.value;startTransition(()=>router.push(`/workspace/homework/progress?book=${id}`));}}><option value="" disabled>請選簿本</option>{books.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label><span role="status">{pending?'載入中…':''}</span></div>;
}
