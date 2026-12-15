'use client';
import type {HomeworkException} from '../../../lib/homework-exceptions';
import {validDate} from '../../../lib/calendar';
import ui from '../../workspace/homework/visual.module.css';
import {useEffect,useState} from 'react';
import {readDemoClassroom,saveDemoClassroom,type DemoClassroom} from '../../../lib/demo-classroom';
import {demoHomework} from '../../../lib/demo-homework';
import {taipeiToday} from '../../../lib/calendar';
import Link from 'next/link';
import {PreviewRosterSize} from '../roster-size';
import {HomeworkReview,type ReviewAssignment,type ReviewCheck} from '../../workspace/homework/review';
import {validHomeworkStatus} from '../../../lib/homework';
import styles from '../../workspace/homework/page.module.css';
import shared from '../../workspace/workspace.module.css';
const catalog=['國語／國語習作','數學／數學習作','自然／自然習作'];
const assignments=[{id:'demo-chinese',title:`${catalog[0]} 第六課，12–15 頁`,workbook:catalog[0],contact_day:'2026-12-01',due_day:'2026-12-02'},{id:'demo-math',title:`${catalog[1]} 34–35 頁`,workbook:catalog[1],contact_day:'2026-12-01',due_day:'2026-12-02'}];
const manyAssignments=[...assignments,...Array.from({length:6},(_,i)=>({id:`demo-extra-${i}`,title:`${catalog[i%3]} 第 ${i+2} 單元`,workbook:catalog[i%3],contact_day:'2026-12-01',due_day:'2026-12-02'}))];
const history=catalog.flatMap((workbook,b)=>Array.from({length:6},(_,i)=>({id:`history-${b}-${i}`,title:`${i*4+1}–${i*4+4} 頁`,workbook,contact_day:`2026-11-${String(3+i*3).padStart(2,'0')}`,due_day:`2026-11-${String(4+i*3).padStart(2,'0')}`})));
const students=Array.from({length:35},(_,i)=>({id:`demo-student-${i+1}`,seat:i+1,name:`示範學生${String(i+1).padStart(2,'0')}`}));
const seed:ReviewCheck[]=[...history,...manyAssignments].flatMap((assignment,a)=>students.map((student,i)=>({assignment_id:assignment.id,student_id:student.id,status:(['missing','pending','correction','completed'] as const)[(i+a)%4]})));
export function HomeworkPreview({arranged=false,initialDay}:{arranged?:boolean;initialDay?:string}){
 const [room,setRoom]=useState<DemoClassroom|null>(null),[ready,setReady]=useState(false);useEffect(()=>{if(arranged){setReady(true);return;}const saved=readDemoClassroom();if(saved){setRoom(saved);setDay(initialDay??taipeiToday());setChecks(saved.homeworkChecks??[]);}setReady(true);},[arranged,initialDay]);
 const [day,setDay]=useState(initialDay??'2026-12-02'),[failure,setFailure]=useState(false),[many,setMany]=useState(false),[rosterSize,setRosterSize]=useState(9),[mode,setMode]=useState<'daily'|'workbook'>('daily'),[book,setBook]=useState(catalog[0]),[checks,setChecks]=useState(seed);
 const linked=room?demoHomework(room):null,roster=linked?.students??students.slice(0,rosterSize);
 const arrangedAssignments=assignments.map((a,i)=>({...a,due_day:i===0?'2026-12-01':a.due_day,exceptions:(i===0?[{assignment_id:a.id,student_id:students[0].id,kind:'extended',due_day:'2026-12-02',version:1}]:[{assignment_id:a.id,student_id:students[1].id,kind:'extended',due_day:'2026-12-03',version:1},{assignment_id:a.id,student_id:students[2].id,kind:'exempt',due_day:null,version:1}]) as HomeworkException[]}));
 const availableDaily:(ReviewAssignment&{workbook:string})[]=linked?.assignments??(arranged?arrangedAssignments:many?manyAssignments:assignments);
 const daily=availableDaily.filter(item=>item.due_day===day||item.exceptions?.some(e=>e.due_day===day)),all=[...(linked?[]:history),...availableDaily],bookItems=all.filter(a=>a.workbook===(linked?(availableDaily.some(a=>a.workbook===book)?book:availableDaily[0]?.workbook):book)).sort((a,b)=>b.contact_day.localeCompare(a.contact_day)||a.id.localeCompare(b.id)).map(a=>({...a,title:a.title.startsWith(book+' ')?a.title.slice(book.length+1):a.title}));
 const books=linked?[...new Set(availableDaily.map(a=>a.workbook))]:catalog,selectedBook=books.includes(book)?book:books[0]??'';
 async function save(form:FormData){await new Promise(resolve=>setTimeout(resolve,500));if(failure)return {ok:false,message:'示範儲存失敗，請核對後重試。'};
  const status=String(form.get('status')),assignment_id=String(form.get('assignmentId')),student_id=String(form.get('studentId'));
  if(!validHomeworkStatus(status))return {ok:false,message:'無效示範狀態。'};
  const latest=room?readDemoClassroom()??room:null;const next=[...(latest?.homeworkChecks??checks).filter(c=>c.assignment_id!==assignment_id||c.student_id!==student_id),{assignment_id,student_id,status}];if(latest&&!saveDemoClassroom({...latest,homeworkChecks:next}))return {ok:false,message:'瀏覽器無法保留示範資料，請重試。'};setChecks(next);if(latest)setRoom({...latest,homeworkChecks:next});return {ok:true,message:'示範狀態已儲存，不發扣金幣。'};
 }
 if(!ready)return <p role="status">載入示範班級中…</p>;
 return <div className={`${shared.root} ${ui.previewRoot}`}><div className={ui.previewBar}><strong>作業繳交示範 · 不寫入班級資料</strong>{!room&&<details><summary>測試設定</summary><div className={styles.previewSettings}><label>作業<select value={many?'8':'2'} onChange={e=>setMany(e.target.value==='8')}><option value="2">2 項</option><option value="8">8 項</option></select></label><PreviewRosterSize value={rosterSize} onChange={setRosterSize}/><label><input type="checkbox" checked={failure} onChange={e=>setFailure(e.target.checked)}/> 模擬失敗</label><span>重新整理還原，資料僅存此頁。</span><Link href="/demo/contact-book">聯絡簿預覽</Link><Link href="/demo/workspace">工作台預覽</Link></div></details>}{room&&<Link href="/demo/contact-basic">返回聯絡簿</Link>}</div><div className={shared.legacyContent}><main className={ui.visual}><header className={ui.heading}><h1>作業繳交</h1><div className={ui.views} role="group" aria-label="切換檢核檢視"><button type="button" aria-pressed={mode==='daily'} onClick={()=>setMode('daily')}>當日檢核</button><button type="button" aria-pressed={mode==='workbook'} onClick={()=>setMode('workbook')}>簿本總覽</button></div>{mode==='daily'&&<div className={ui.date}><label>繳交日<input type="date" value={day} min="2000-01-01" max="2100-12-31" onChange={event=>{if(validDate(event.target.value))setDay(event.target.value);}}/></label>{day!==(room?taipeiToday():'2026-12-02')&&<button type="button" onClick={()=>setDay(room?taipeiToday():'2026-12-02')}>{room?'回到今天':'回到示範日期'}</button>}</div>}</header>{mode==='workbook'&&<div className={ui.book}><label>簿本<select value={selectedBook} onChange={e=>setBook(e.target.value)}>{books.map(name=><option key={name}>{name}</option>)}</select></label><span>{room?.setup?.term?.name??'上學期'}</span></div>}<HomeworkReview visual key={`${mode}:${book}:${many}:${rosterSize}`} preview classId="demo-class" completion={mode==='workbook'?{}:undefined} assignments={mode==='daily'?daily:bookItems} students={roster} checks={checks} save={save} day={mode==='daily'?day:undefined}/></main></div></div>;
}
