import React from 'react';
import styles from './view.module.css';
import {displayText} from '../../../lib/display-settings';
import {orderDebt,type DebtPreference} from '../../../lib/debt-order';
import {studentWork,type DebtAssignment,type DebtCheck} from '../../../lib/debts';
import {studentLearning,type PassportPlan,type PassportCheck,type ReadingCheck} from '../../../lib/learning-debts';
import {type Term} from '../../../lib/calendar';
export type Data={preferences?:DebtPreference[];day:string;students:{id:string;seat:number;name:string}[];assignments:(DebtAssignment&{book_name:string})[];checks:DebtCheck[];learning:{term:Term|null;plans:PassportPlan[];passport_checks:PassportCheck[];reading_checks:ReadingCheck[];reading_enabled:boolean;reading_kinds?:string[]}};
export function DebtsView({data}:{data:Data}){
 const columns=data.students.length>9?5:Math.max(1,Math.min(3,data.students.length));
 return <main style={{height:'100%',boxSizing:'border-box',padding:'clamp(12px,1vw,24px)',display:'flex',flexDirection:'column',gap:12,background:'#071020',color:'#eef5ff',fontSize:displayText('clamp(14px,1vw,24px)')}}>
 <header style={{flexShrink:0,display:'flex',alignItems:'center',gap:24}}><h1 style={{fontSize:displayText('clamp(24px,1.8vw,44px)'),margin:'4px 0'}}>待完成作業</h1></header>
 {!data.learning.term?<p>尚無啟用學期。</p>:<section tabIndex={0} aria-label="學生待完成卡片" style={{flex:1,minHeight:0,display:'grid',gridTemplateColumns:`repeat(${columns},minmax(0,1fr))`,overflowY:'auto',overscrollBehavior:'contain',gridAutoRows:data.students.length>9?'minmax(calc(clamp(260px,18vw,440px) * var(--pilot-display-scale,1)),1fr)':'minmax(0,1fr)',gap:'clamp(8px,.8vw,20px)'}}>
 {data.students.map(s=>{
  const work=studentWork(data.assignments,data.checks,s.id,data.day),learning=studentLearning(data.learning.term!,data.day,s.id,data.learning.plans,data.learning.passport_checks,data.learning.reading_checks,data.learning.reading_enabled,data.learning.reading_kinds);
  const learningBlocked=learning.passports.length+learning.reading.length>0;
  const preference=data.preferences?.find(p=>p.student_id===s.id&&p.term_id===data.learning.term?.id);
  const pending=orderDebt([...work.unfinished.map(a=>({id:a.id,label:`${data.assignments.find(x=>x.id===a.id)?.book_name??''} ${a.content}`,title:data.assignments.find(x=>x.id===a.id)?.book_name??'作業',detail:a.content,status:a.status==='pending'?'等老師檢查':a.status==='correction'?'請訂正':'請繳交'})),...learning.passports.map(p=>({...p,title:p.label.replace(/ W[0-9]+$/,''),detail:`第 ${p.week} 週`,status:'請完成'})),...learning.reading.map(p=>({...p,title:p.label.replace(/ [0-9]{4}-[0-9]{2}$/, ''),detail:p.label.match(/[0-9]{4}-[0-9]{2}$/)?.[0]??'',status:'請完成'}))],preference?.ordered_keys);
  return <article key={s.id} className={styles.card} style={{minHeight:0,minWidth:0,display:'flex',flexDirection:'column',padding:'clamp(8px,.8vw,20px)',border:'1px solid #475569',borderRadius:12,background:'#111e33',overflowWrap:'anywhere'}}>
   <header className={styles.heading}><h2 className={styles.name}>{s.seat}　{s.name}</h2>{pending[0]&&<p className={styles.status} style={{color:pending[0].status==='等老師檢查'?'#9ecfff':'#ffbd8c'}}>{pending[0].status}</p>}</header>
   <div role="region" tabIndex={0} aria-label={`${s.seat} 號 ${s.name}待完成內容`} className={styles.content}>
   {pending[0]?<><p className={styles.priority}>{pending[0].title} <span>{pending[0].detail}</span></p>{preference?.show_more!==false&&pending.length>1&&<><ol start={2} className={styles.next}>{pending.slice(1,3).map(p=><li key={p.id}>{p.label}</li>)}</ol><details className={styles.more}><summary>接下來 {Math.min(2,pending.length-1)} 項</summary><ol start={2}>{pending.slice(1,3).map(p=><li key={p.id}>{p.label}</li>)}</ol></details></>}</>:<p style={{color:'#87e1b8',fontSize:displayText('clamp(22px,1.4vw,48px)'),margin:'12px 0'}}>全部完成</p>}
   </div>
   <p className={styles.meta} style={{flexShrink:0,margin:0,color:'#b9c7d9',lineHeight:1.2}}>作業 {work.unfinished.length} 項 · 護照 {learning.passports.length} 項 · 閱讀／讀報 {learning.reading.length} 項</p>
   <p className={styles.meta} style={{flexShrink:0,margin:0,lineHeight:1.2,display:'flex',gap:8,flexWrap:'wrap'}}><span style={{color:work.blocksBreak||learningBlocked?'#fda4af':'#87e1b8'}}>{work.blocksBreak||learningBlocked?'不能下課':'可以下課'}</span><span style={{color:work.blocksShop||learningBlocked?'#fda4af':'#87e1b8'}}>{work.blocksShop||learningBlocked?'商店暫停':'可以兌換'}</span></p>
  </article>;
 })}
 </section>}</main>;
}
