'use client';
import React,{useState} from 'react';
import {DisplayControlDock} from '../seat-dock';
import styles from './view.module.css';
import {orderDebt,type DebtPreference} from '../../../lib/debt-order';
import {studentWork,type DebtAssignment,type DebtCheck} from '../../../lib/debts';
import {studentLearning,type PassportPlan,type PassportCheck,type ReadingCheck,type PeriodicSource} from '../../../lib/learning-debts';
import {type Term} from '../../../lib/calendar';
export type Data={reading_names?:Record<string,string>;learning_policy?:{enforce_break:boolean;enforce_shop:boolean};preferences?:DebtPreference[];day:string;students:{id:string;seat:number;name:string}[];assignments:(DebtAssignment&{book_name:string})[];checks:DebtCheck[];learning:{periodic_tasks?:PeriodicSource[];term:Term|null;plans:PassportPlan[];passport_checks:PassportCheck[];reading_checks:ReadingCheck[];reading_enabled:boolean;reading_kinds?:string[]}};
export function DebtsView({data}:{data:Data}){
 const [page,setPage]=useState(0),students=[...data.students].sort((a,b)=>a.seat-b.seat),pages=Math.max(1,Math.ceil(students.length/10)),current=Math.min(page,pages-1),visible=students.slice(current*10,(current+1)*10);
 return <main className={styles.page}>
 <h1>待完成作業</h1>
 {!data.learning.term?<p>尚無啟用學期。</p>:!students.length?<p>尚無學生。</p>:<section aria-label="學生待完成卡片" className={styles.grid}>
 {visible.map(s=>{
  const work=studentWork(data.assignments,data.checks,s.id,data.day),learning=studentLearning(data.learning.term!,data.day,s.id,data.learning.plans,data.learning.passport_checks,data.learning.reading_checks,data.learning.reading_enabled,data.learning.reading_kinds,data.reading_names,data.learning.periodic_tasks);
  const learningBlocked=learning.passports.length+learning.reading.length>0;
  const preference=data.preferences?.find(p=>p.student_id===s.id&&p.term_id===data.learning.term?.id);
  const pending=orderDebt([...work.unfinished.map(a=>({id:a.id,label:`${data.assignments.find(x=>x.id===a.id)?.book_name??''} ${a.content}`,title:data.assignments.find(x=>x.id===a.id)?.book_name??'作業',detail:a.content,status:a.status==='pending'?'等老師檢查':a.status==='correction'?'請訂正':'請繳交'})),...learning.passports.map(p=>({...p,title:p.label.replace(/ W[0-9]+$/,''),detail:`第 ${p.week} 週`,status:'請完成'})),...learning.reading.map(p=>({...p,title:p.label.replace(/ [0-9]{4}-[0-9]{2}$/, ''),detail:p.label.match(/[0-9]{4}-[0-9]{2}$/)?.[0]??'',status:'請完成'}))],preference?.ordered_keys);
  const blockedBreak=data.learning_policy?.enforce_break!==false&&(work.blocksBreak||learningBlocked),blockedShop=data.learning_policy?.enforce_shop!==false&&(work.blocksShop||learningBlocked);
  return <article key={s.id} className={styles.card} data-blocked={blockedBreak||blockedShop}>
   <header className={styles.heading}><h2 className={styles.name}>{s.seat} {s.name}</h2><div className={styles.badges}><span data-blocked={blockedBreak}>{blockedBreak?'不能下課':'可以下課'}</span><span data-blocked={blockedShop} data-shop="true">{blockedShop?'商店暫停':'可以兌換'}</span></div></header>
   <div role="region" tabIndex={0} aria-label={`${s.seat} 號 ${s.name}待完成內容`} className={styles.content}>
   {pending[0]?<><div className={styles.priority}><p className={styles.priorityLabel}>下一個先完成</p><p className={styles.priorityTitle}>{pending[0].label}</p><p className={styles.note}>{pending[0].status}</p></div>{preference?.show_more!==false&&pending.length>1&&<ol start={2} aria-label="接下來兩項待完成作業" className={styles.next}>{pending.slice(1,3).map((p,i)=><li key={p.id}><span className={styles.number}>{i+2}.</span><div><p>{p.label}</p>{['請訂正','等老師檢查'].includes(p.status)&&<p className={styles.note}>{p.status}</p>}</div></li>)}</ol>}</>:<p className={styles.done}>所有需要完成的項目都已完成。</p>}
   </div>
   <div className={styles.totals}><div><span>護照</span><strong data-empty={!learning.passports.length}>{learning.passports.length}<small>項</small></strong></div><div title="作業及閱讀／讀報" aria-label={`作業 ${work.unfinished.length+learning.reading.length} 項`}><span>作業</span><strong data-empty={!(work.unfinished.length+learning.reading.length)}>{work.unfinished.length+learning.reading.length}<small>項</small></strong></div></div>
  </article>;
 })}
 </section>}
 {data.learning.term&&pages>1&&<DisplayControlDock><div className={styles.pager} role="group" aria-label="待完成作業分頁"><button disabled={current===0} onClick={()=>setPage(current-1)}>上一頁</button><span aria-live="polite">{current*10+1}–{Math.min((current+1)*10,students.length)}／{students.length}人</span><button disabled={current===pages-1} onClick={()=>setPage(current+1)}>下一頁</button></div></DisplayControlDock>}
 </main>;
}
