'use client';
import React,{useState} from 'react';
import Link from 'next/link';
import {PreviewRosterSize} from '../roster-size';
import {AttendanceReview,type AttendanceRecord} from '../../workspace/attendance/review';
import {validAttendanceDay,adjacentAttendanceDay} from '../../../lib/attendance';
import styles from '../../workspace/attendance/review.module.css';
import shared from '../../workspace/workspace.module.css';
const students=Array.from({length:35},(_,i)=>({id:`demo-${i+1}`,seat:i+1,name:`示範學生${String(i+1).padStart(2,'0')}`}));
const today='2026-12-03';
export function AttendancePreview(){const [day,setDay]=useState(today),[rosterSize,setRosterSize]=useState(9),[failure,setFailure]=useState(false),[records,setRecords]=useState<Record<string,AttendanceRecord[]>>({[today]:students.slice(0,6).map((student,i)=>({student_id:student.id,absent:i===1}))});
 function change(next:string|null){if(next&&validAttendanceDay(next))setDay(next);}
 return <div className={shared.root}><div className={styles.preview}><strong>介面預覽・虛構名冊，日期與紀錄只保留於本頁</strong><PreviewRosterSize value={rosterSize} onChange={setRosterSize}/><label><input type="checkbox" checked={failure} onChange={event=>setFailure(event.target.checked)}/>模擬儲存失敗</label><Link href="/demo/passports">護照預覽</Link></div><main className={styles.page}><header className={styles.header}><h1>出缺席</h1><div className={styles.dateForm}><label>日期 <input key={day} type="date" name="day" defaultValue={day} required min="2000-01-01" max="2100-12-31" onChange={event=>change(event.currentTarget.value)}/></label></div></header><div className={styles.dateForm} style={{marginBottom:12}}><button onClick={()=>change(adjacentAttendanceDay(day,-1))}>前一天</button><button onClick={()=>change(today)}>示範今天</button><button onClick={()=>change(adjacentAttendanceDay(day,1))}>後一天</button><span>{day}</span></div><AttendanceReview key={day} classId="demo" day={day} students={students.slice(0,rosterSize)} records={records[day]??[]} preview simulateFailure={failure} onPreviewSave={(student_id,absent)=>setRecords(old=>({...old,[day]:[...(old[day]??[]).filter(record=>record.student_id!==student_id),{student_id,absent}]}))}/><details className={styles.help}><summary>登記說明</summary><p>預設全班出席，只需標記請假學生；修改成功後才更新人數。示範不改任務、代班或金幣，切換日期可回來查看本頁已登記的紀錄。</p></details></main></div>;
}
