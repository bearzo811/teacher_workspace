'use client';
import React,{useEffect,useId,useRef} from 'react';
import type {DutyJob} from '../../../lib/duty';
import {simpleDutyIssues} from '../../../lib/duty-rotation';
import styles from './review.module.css';
export function WorkSettings({jobs,students,onChange,onContinue}:{jobs:DutyJob[];students:number;onChange:(jobs:DutyJob[])=>void;onContinue:()=>void}){
 const inputId=useId(),newInput=useRef<string|null>(null);const issues=simpleDutyIssues(jobs,students);
 useEffect(()=>{if(newInput.current){document.getElementById(newInput.current)?.focus();newInput.current=null;}},[jobs,inputId]);
 function add(){const id=crypto.randomUUID();newInput.current=`${inputId}-${id}`;onChange([...jobs,{id,name:'',slots:1,group:'值日',weight:1,exclusive:false}]);}
 return <section className={styles.settings}><h2>1. 有哪些工作？</h2><div className={styles.roleHead} aria-hidden><span>工作名稱</span><span>人數</span><span/></div>{jobs.map((job,index)=><div className={styles.role} key={job.id}><input id={`${inputId}-${job.id}`} aria-label={`工作 ${index+1} 名稱`} value={job.name} maxLength={60} placeholder="例如：掃地" onChange={event=>onChange(jobs.map((old,i)=>i===index?{...old,name:event.target.value}:old))}/><label className={styles.staffing}><span className={styles.screenReader}>工作 {index+1} 人數</span><input type="number" min={1} max={35} value={job.slots||''} onChange={event=>onChange(jobs.map((old,i)=>i===index?{...old,slots:Number(event.target.value)}:old))}/><span>人</span></label><button type="button" aria-label={`移除工作 ${index+1}`} onClick={()=>onChange(jobs.filter((_,i)=>i!==index))}>移除</button></div>)}<button type="button" className={styles.addRole} disabled={jobs.length>=30} onClick={add}>＋ 新增工作</button>{jobs.length>0&&issues.length>0&&<p role="alert" className={styles.error}>{issues[0]}</p>}<div className={styles.footer}><button type="button" className={styles.primary} disabled={issues.length>0} onClick={onContinue}>下一步</button></div></section>;
}
