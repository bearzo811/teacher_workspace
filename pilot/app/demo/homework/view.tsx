'use client';
import {useState} from 'react';
import Link from 'next/link';
import {HomeworkReview} from '../../workspace/homework/review';
import type {ReviewCheck} from '../../workspace/homework/review';
import styles from '../../workspace/homework/page.module.css';
import shared from '../../workspace/workspace.module.css';
const assignments=[{id:'demo-chinese',title:'國語／國語習作 第六課，12–15 頁',contact_day:'2026-12-01',due_day:'2026-12-02'},{id:'demo-math',title:'數學／數學習作 34–35 頁',contact_day:'2026-12-01',due_day:'2026-12-02'}];
const manyAssignments=[...assignments,...Array.from({length:6},(_,i)=>({id:`demo-extra-${i}`,title:`${['國語／國語習作','數學／數學習作','自然／自然習作'][i%3]} 第 ${i+2} 單元`,contact_day:'2026-12-01',due_day:'2026-12-02'}))];
const students=Array.from({length:30},(_,i)=>({id:`demo-student-${i+1}`,seat:i+1,name:`示範學生${String(i+1).padStart(2,'0')}`}));
const checks:ReviewCheck[]=students.map((student,i)=>({assignment_id:assignments[0].id,student_id:student.id,status:(['missing','pending','correction','completed'] as const)[i%4]}));
export function HomeworkPreview(){
 const [failure,setFailure]=useState(false),[many,setMany]=useState(false),[rosterSize,setRosterSize]=useState(9);
 async function save(){await new Promise(resolve=>setTimeout(resolve,500));return failure?{ok:false,message:'示範儲存失敗，請核對後重試。'}:{ok:true,message:'示範狀態已儲存，不發扣金幣。'};}
 return <div className={shared.root}><div className={styles.previewBar}><strong>介面預覽・虛構資料，不寫入資料庫</strong><details><summary>測試設定</summary><div className={styles.previewSettings}><label>作業<select value={many?'8':'2'} onChange={e=>setMany(e.target.value==='8')}><option value="2">2 項</option><option value="8">8 項</option></select></label><label>學生<select value={rosterSize} onChange={e=>setRosterSize(Number(e.target.value))}><option value="9">9 位</option><option value="30">30 位（壓力測試）</option></select></label><label><input type="checkbox" checked={failure} onChange={e=>setFailure(e.target.checked)}/> 模擬失敗</label><span>切換情境或重新整理會還原。</span><Link href="/demo/contact-book">聯絡簿預覽</Link><Link href="/demo/workspace">工作台預覽</Link></div></details></div><div className={shared.legacyContent}><main className={styles.page}><header className={styles.header}><h1>作業檢核</h1><span className={styles.demoDate}>繳交日 2026-12-02</span></header><HomeworkReview key={`${many}:${rosterSize}`} preview classId="demo-class" assignments={many?manyAssignments:assignments} students={students.slice(0,rosterSize)} checks={checks} save={save}/></main></div></div>;
}
