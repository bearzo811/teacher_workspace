'use client';
import {useState} from 'react';
import Link from 'next/link';
import {HomeworkReview} from '../../workspace/homework/review';
import type {ReviewCheck} from '../../workspace/homework/review';
import styles from '../../workspace/contact-book/contact-book.module.css';
import shared from '../../workspace/workspace.module.css';
const assignments=[{id:'demo-chinese',title:'國語／國語習作 第六課，12–15 頁',contact_day:'2026-12-01',due_day:'2026-12-02'},{id:'demo-math',title:'數學／數學習作 34–35 頁',contact_day:'2026-12-01',due_day:'2026-12-02'}];
const manyAssignments=[...assignments,...Array.from({length:6},(_,i)=>({id:`demo-extra-${i}`,title:`${['國語／國語習作','數學／數學習作','自然／自然習作'][i%3]} 第 ${i+2} 單元`,contact_day:'2026-12-01',due_day:'2026-12-02'}))];
const students=Array.from({length:30},(_,i)=>({id:`demo-student-${i+1}`,seat:i+1,name:`示範學生${String(i+1).padStart(2,'0')}`}));
const checks:ReviewCheck[]=students.map((student,i)=>({assignment_id:assignments[0].id,student_id:student.id,status:(['missing','pending','correction','completed'] as const)[i%4]}));
export function HomeworkPreview(){
 const [failure,setFailure]=useState(false),[many,setMany]=useState(false);
 async function save(){await new Promise(resolve=>setTimeout(resolve,500));return failure?{ok:false,message:'示範儲存失敗：選擇仍保留，取消模擬失敗後可重試。'}:{ok:true,message:'示範狀態已儲存，只保留於此預覽，不發扣金幣。'};}
 return <div className={shared.root}><div className={shared.preview}><p><strong>作業檢核介面預覽</strong><span>30 位虛構學生，不連資料庫；重新整理還原。</span></p><div><label>作業情境 <select value={many?"8":"2"} onChange={e=>setMany(e.target.value==="8")}><option value="2">2 項作業</option><option value="8">8 項作業</option></select></label><label><input type="checkbox" checked={failure} onChange={e=>setFailure(e.target.checked)}/> 模擬儲存失敗</label><Link href="/demo/contact-book">聯絡簿預覽 ↗</Link><Link href="/demo/workspace">工作台預覽 ↗</Link></div></div><div className={shared.legacyContent}><main className={styles.page}><header className={styles.heading}><div><p>示範四年甲班</p><h1>作業檢核</h1><p>查看這一天應繳的作業，逐位確認繳交與訂正。</p></div></header><div className={styles.dateBar}><strong>繳交日期　2026-12-02</strong><span>此預覽固定日期，不切換真實紀錄。</span></div><p className={styles.dayContext}>2026-12-02 應繳 · 共 {many?8:2} 項作業<span>依繳交日顯示，不是今天聯絡簿新指派的作業。</span></p><HomeworkReview key={many?"many":"few"} preview classId="demo-class" assignments={many?manyAssignments:assignments} students={students} checks={checks} save={save}/></main></div></div>;
}
