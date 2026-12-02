'use client';
import {useState} from 'react';
import Link from 'next/link';
import {HomeworkReview,type ReviewCheck} from '../../workspace/homework/review';
import {validHomeworkStatus} from '../../../lib/homework';
import styles from '../../workspace/homework/page.module.css';
import shared from '../../workspace/workspace.module.css';
const catalog=['國語／國語習作','數學／數學習作','自然／自然習作'];
const assignments=[{id:'demo-chinese',title:`${catalog[0]} 第六課，12–15 頁`,workbook:catalog[0],contact_day:'2026-12-01',due_day:'2026-12-02'},{id:'demo-math',title:`${catalog[1]} 34–35 頁`,workbook:catalog[1],contact_day:'2026-12-01',due_day:'2026-12-02'}];
const manyAssignments=[...assignments,...Array.from({length:6},(_,i)=>({id:`demo-extra-${i}`,title:`${catalog[i%3]} 第 ${i+2} 單元`,workbook:catalog[i%3],contact_day:'2026-12-01',due_day:'2026-12-02'}))];
const history=catalog.flatMap((workbook,b)=>Array.from({length:6},(_,i)=>({id:`history-${b}-${i}`,title:`${i*4+1}–${i*4+4} 頁`,workbook,contact_day:`2026-11-${String(3+i*3).padStart(2,'0')}`,due_day:`2026-11-${String(4+i*3).padStart(2,'0')}`})));
const students=Array.from({length:30},(_,i)=>({id:`demo-student-${i+1}`,seat:i+1,name:`示範學生${String(i+1).padStart(2,'0')}`}));
const seed:ReviewCheck[]=[...history,...manyAssignments].flatMap((assignment,a)=>students.map((student,i)=>({assignment_id:assignment.id,student_id:student.id,status:(['missing','pending','correction','completed'] as const)[(i+a)%4]})));
export function HomeworkPreview(){
 const [failure,setFailure]=useState(false),[many,setMany]=useState(false),[rosterSize,setRosterSize]=useState(9),[mode,setMode]=useState<'daily'|'workbook'>('daily'),[book,setBook]=useState(catalog[0]),[checks,setChecks]=useState(seed);
 const daily=many?manyAssignments:assignments,all=[...history,...daily],bookItems=all.filter(a=>a.workbook===book).map(a=>({...a,title:a.title.startsWith(book+' ')?a.title.slice(book.length+1):a.title}));
 async function save(form:FormData){await new Promise(resolve=>setTimeout(resolve,500));if(failure)return {ok:false,message:'示範儲存失敗，請核對後重試。'};
  const status=String(form.get('status')),assignment_id=String(form.get('assignmentId')),student_id=String(form.get('studentId'));
  if(!validHomeworkStatus(status))return {ok:false,message:'無效示範狀態。'};
  setChecks(old=>[...old.filter(c=>c.assignment_id!==assignment_id||c.student_id!==student_id),{assignment_id,student_id,status}]);return {ok:true,message:'示範狀態已儲存，不發扣金幣。'};
 }
 return <div className={shared.root}><div className={styles.previewBar}><strong>介面預覽・虛構資料，不寫入資料庫</strong><details><summary>測試設定</summary><div className={styles.previewSettings}><label>作業<select value={many?'8':'2'} onChange={e=>setMany(e.target.value==='8')}><option value="2">2 項</option><option value="8">8 項</option></select></label><label>學生<select value={rosterSize} onChange={e=>setRosterSize(Number(e.target.value))}><option value="9">9 位</option><option value="30">30 位（壓力測試）</option></select></label><label><input type="checkbox" checked={failure} onChange={e=>setFailure(e.target.checked)}/> 模擬失敗</label><span>重新整理還原，資料僅存此頁。</span><Link href="/demo/contact-book">聯絡簿預覽</Link><Link href="/demo/workspace">工作台預覽</Link></div></details></div><div className={shared.legacyContent}><main className={styles.page}><header className={styles.header}><h1>作業檢核</h1><span className={styles.demoDate}>{mode==='daily'?'繳交日':'統計至'} 2026-12-02</span><div className={styles.views} role="group" aria-label="切換檢核檢視"><button type="button" aria-pressed={mode==='daily'} onClick={()=>setMode('daily')}>當日檢核</button><button type="button" aria-pressed={mode==='workbook'} onClick={()=>setMode('workbook')}>簿本總覽</button></div></header>{mode==='workbook'&&<div className={styles.dateForm} style={{marginBottom:12}}><label>簿本<select value={book} onChange={e=>setBook(e.target.value)}>{catalog.map(name=><option key={name}>{name}</option>)}</select></label><span className={styles.demoDate}>上學期・包含歷次作業</span></div>}<HomeworkReview key={`${mode}:${book}:${many}:${rosterSize}`} preview classId="demo-class" completion={mode==='workbook'?{cutoff:'2026-12-02'}:undefined} assignments={mode==='daily'?daily:bookItems} students={students.slice(0,rosterSize)} checks={checks} save={save}/>{mode==='workbook'&&<details className={styles.help}><summary>完成率說明</summary><p>已完成訂正份數／應繳份數；待確認與未訂正算已交，不算已完成。</p></details>}</main></div></div>;
}
