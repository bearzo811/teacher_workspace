'use client';
import React,{useState} from 'react';
import styles from './review.module.css';
export type PublishedDutyMonth={days:string[];assignments:{id:string;day:string;student_id:string;student_name:string;job_id:string;job_name:string;group:string;slot:number}[]};
export function PublishedDutyReview({data,today}:{data:PublishedDutyMonth;today:string}){
 const groups=Array.from(new Set(data.assignments.map(row=>row.group))),[selected,setSelected]=useState(''),group=groups.includes(selected)?selected:groups[0];
 const key=(row:PublishedDutyMonth['assignments'][number])=>`${row.job_id}:${row.job_name}:${row.slot}`;
 const columns=Array.from(new Map(data.assignments.filter(row=>row.group===group).map(row=>[key(row),row])).values());
 if(!data.days.length)return <p>本月在此學期內沒有上課日。</p>;
 if(!data.assignments.length)return <p>本月尚未發布值日表，請先設定工作並檢查輪排。</p>;
 return <><div className={styles.periodNav} role="group" aria-label="已發布工作時段">{groups.map(name=><button type="button" key={name} aria-pressed={group===name} onClick={()=>setSelected(name)}>{name}</button>)}</div><div className={styles.scheduleScroll} role="region" aria-label="已發布每月值日表，可捲動" tabIndex={0}><table className={styles.schedule}><caption className={styles.screenReader}>{group} 已發布班表，只讀紀錄。</caption><thead><tr><th scope="col">日期</th>{columns.map(row=><th scope="col" key={key(row)}>{row.job_name}{columns.some(other=>other.job_id===row.job_id&&other.slot!==row.slot)&&<small>名額 {row.slot}</small>}</th>)}</tr></thead><tbody>{data.days.map(day=><tr key={day}><th scope="row">{day.slice(5)}{day===today&&<small>今天</small>}</th>{columns.map(column=>{const row=data.assignments.find(item=>item.day===day&&item.group===group&&key(item)===key(column));return <td key={key(column)}>{row?.student_name??'—'}</td>;})}</tr>)}</tbody></table></div></>;
}
