'use client';
import React,{useState} from 'react';
import Link from 'next/link';
import {demoDebtRows,term,day} from './fixtures';
import type {DebtPreference} from '../../../lib/debt-order';
import {DebtOverview} from '../../workspace/debts/overview';
import styles from '../../workspace/debts/overview.module.css';
import shared from '../../workspace/workspace.module.css';
export function DebtPreview(){
 const [preferences,setPreferences]=useState<DebtPreference[]>([]),[failure,setFailure]=useState(false),[message,setMessage]=useState('');
 const rows=demoDebtRows(preferences);
 async function save(form:FormData){await new Promise(resolve=>setTimeout(resolve,400));if(failure)return {ok:false,message:'示範儲存失敗，本次排序仍保留。'};const student=String(form.get('student')),keys=JSON.parse(String(form.get('keys'))) as string[];setPreferences(old=>[...old.filter(p=>p.student_id!==student),{student_id:student,term_id:term.id,ordered_keys:keys,show_more:form.get('show_more')==='yes',version:(old.find(p=>p.student_id===student)?.version??0)+1}]);setMessage('排序已儲存（僅限本頁示範）。');return {ok:true,message:'示範設定已儲存。'};}
 return <div className={shared.root}><div className={styles.preview}><strong>介面預覽・9 位虛構學生，不寫入班級資料</strong><label><input type="checkbox" checked={failure} onChange={e=>setFailure(e.target.checked)}/> 模擬排序儲存失敗</label><Link href="/demo/homework">作業繳交預覽</Link></div><div className={shared.legacyContent}><main className={styles.page}><header className={styles.header}><h1>待完成清單</h1><span className={styles.scope}>示範上學期 · 截至 {day}</span><Link className={styles.printAll} href="/demo/debts/print">列印全班清單</Link></header>{message&&<p role="status">{message}</p>}<DebtOverview rows={rows} classId="demo-class" termId={term.id} from={term.start_date} day={day} active preferencesReady preview onPreviewSave={save}/></main></div></div>;
}
