'use client';
import React,{useState} from 'react';
import Link from 'next/link';
import {PreviewRosterSize} from '../roster-size';
import {RoutineReview} from '../../workspace/routines/review';
import {validAttendanceDay,adjacentAttendanceDay} from '../../../lib/attendance';
import type {RoutineCheck} from '../../../lib/routines';
import styles from '../../workspace/routines/review.module.css';
import shared from '../../workspace/workspace.module.css';
const today='2026-12-03',students=Array.from({length:35},(_,i)=>({id:`demo-${i+1}`,seat:i+1,name:`示範學生${String(i+1).padStart(2,'0')}`}));
export function RoutinePreview(){
 const [day,setDay]=useState(today),[rosterSize,setRosterSize]=useState(9),[failure,setFailure]=useState(false),[ready,setReady]=useState(true),[records,setRecords]=useState<Record<string,RoutineCheck[]>>({[today]:[{student_id:'demo-1',task_key:'morning_cleaning',completed:true},{student_id:'demo-2',task_key:'lunch_brushing',completed:true}]});
 function change(next:string|null){if(next&&validAttendanceDay(next))setDay(next);}
 return <div className={shared.root}><div className={styles.preview}><strong>介面預覽・虛構名冊與上課日，不寫入資料庫</strong><PreviewRosterSize value={rosterSize} onChange={setRosterSize}/><label><input type="checkbox" checked={failure} onChange={event=>setFailure(event.target.checked)}/>模擬儲存失敗</label><label><input type="checkbox" checked={ready} onChange={event=>setReady(event.target.checked)}/>已建立聯絡簿</label><Link href="/demo/attendance">出缺席預覽</Link></div><main className={styles.page}><header className={styles.header}><h1>每日任務</h1><div className={styles.dateForm}><label>日期 <input key={day} type="date" defaultValue={day} min="2000-01-01" max="2100-12-31" required onChange={event=>change(event.currentTarget.value)}/></label></div></header><div className={styles.links}><button onClick={()=>change(adjacentAttendanceDay(day,-1))}>前一天</button><button onClick={()=>change(today)}>示範今天</button><button onClick={()=>change(adjacentAttendanceDay(day,1))}>後一天</button><span>{day}</span></div><RoutineReview key={day} classId="demo" termId="demo" day={day} students={students.slice(0,rosterSize)} records={records[day]??[]} absences={[{student_id:'demo-2',absent:true}]} contactReady={ready} preview simulateFailure={failure} onPreviewSave={record=>setRecords(old=>({...old,[day]:[...(old[day]??[]).filter(item=>item.student_id!==record.student_id||item.task_key!==record.task_key),record]}))}/><details className={styles.help}><summary>任務說明</summary><p>每位學生只佔一列，欄位上方為出席學生完成數。請假學生不計入統計，原紀錄保留。點選後成功才更新，失敗保留原狀態。示範操作只保存在本頁，不發扣金幣。</p></details></main></div>;
}
