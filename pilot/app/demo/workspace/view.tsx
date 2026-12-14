'use client';
import React,{useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {counts,fixture,groups,transition,type Decision,type PreviewTask,type Scenario,type TaskKind} from './model';
import baseStyles from '../../workspace/workspace.module.css';
import calmStyles from './calm.module.css';
import typography from '../../workspace/typography.module.css';
import {featurePreviewUrl} from '../../../lib/feature-setup';
const calmClasses=Object.fromEntries(Object.entries(baseStyles).map(([key,value])=>[key,`${value} ${calmStyles[key]??''} ${key==='root'?typography.teacher:''}`]));
function PreviewLink({calm,href,...props}:React.ComponentProps<typeof Link>&{calm:boolean}){
 const target=typeof href==='string'&&calm&&href.startsWith('/workspace')?(href==='/workspace/today'?'/demo/life-overview':href.startsWith('/workspace/backpacks')?'/demo/backpacks':href==='/workspace/displays'?'/demo/display-settings':href==='/workspace'||href==='/workspace/settings'?'/demo/settings':featurePreviewUrl(href)):calm&&href==='/demo/workspace'?'/demo/workspace/calm':href;
 return <Link href={target} {...props}/>;
}

const shortcuts=[{href:'/workspace/contact-book',label:'聯絡簿'},{href:'/workspace/homework',label:'作業繳交'},{href:'/workspace/passports',label:'護照'},{href:'/workspace/reading',label:'閱讀／讀報'},{href:'/workspace/debts',label:'待完成清單'}];
export function WorkspacePreview({appearance='original'}:{appearance?:'original'|'calm'}={}){
 const calm=appearance==='calm',styles=calm?calmClasses:baseStyles;
 const [menuOpen,setMenuOpen]=useState(false);
 const [scenario,setScenario]=useState<Scenario>('normal'),[tasks,setTasks]=useState(()=>fixture('normal'));
 const [filter,setFilter]=useState<TaskKind|'all'>('all'),[message,setMessage]=useState(''),[failedOnce,setFailedOnce]=useState(false);
 const [verified,setVerified]=useState<Record<string,boolean>>({});
 const inFlight=useRef(new Set<string>()),timers=useRef(new Set<ReturnType<typeof setTimeout>>()),generation=useRef(0);
 useEffect(()=>()=>{for(const timer of timers.current)clearTimeout(timer);},[]);
 const totals=counts(tasks.filter(t=>t.kind!=='cover')),busy=tasks.some(t=>t.phase==='saving');
 function reset(next:Scenario){
  generation.current++;for(const timer of timers.current)clearTimeout(timer);timers.current.clear();inFlight.current.clear();
  setScenario(next);setTasks(fixture(next));setFilter('all');setMessage('預覽已重設，沒有修改任何班級資料。');setFailedOnce(false);setVerified({});
 }
 function decide(id:string,value:Decision){setTasks(current=>transition(current,id,value));}
 function submit(task:PreviewTask){
  if(inFlight.current.has(task.id)||task.phase==='done'||(task.kind!=='homework'&&!verified[task.id]))return;
  inFlight.current.add(task.id);const currentGeneration=generation.current;
  const fail=scenario==='failure'&&!failedOnce;if(fail)setFailedOnce(true);
  setTasks(current=>transition(current,task.id,'start'));setMessage(`正在模擬儲存 ${task.student} 的處理結果。`);
  // Deliberate demonstration of an asynchronous state. No network request or domain write.
  const timer=setTimeout(()=>{
   timers.current.delete(timer);if(currentGeneration!==generation.current)return;inFlight.current.delete(task.id);
   setTasks(current=>transition(current,task.id,fail?'failure':'success'));
   setMessage(fail?'模擬連線中斷：尚未儲存，選擇與確認內容已保留。請按該項目的「重試」。':`預覽操作完成：${task.student}，${task.kind==='homework'?(task.decision==='completed'?'作業已確認完成':'已標記需要訂正'):task.kind==='cover'?'代班已確認':'獎品已核銷'}。未寫入正式資料。`);
   if(!fail){const remove=setTimeout(()=>{timers.current.delete(remove);if(currentGeneration!==generation.current)return;setTasks(current=>current.filter(row=>row.id!==task.id));setMessage('');},2000);timers.current.add(remove);}
  },550);timers.current.add(timer);
 }
 return <div className={styles.root}>
  <a className={styles.skip} href="#workspace-main">跳到主要內容</a>
  <div className={styles.preview}><p><strong>{calm?'舒適版預覽':'介面預覽'}</strong><span>全部為虛構資料，操作只在本頁模擬。</span></p><div>{calm&&<Link href="/demo/workspace">比較原配色</Link>}<label htmlFor="preview-scenario">測試情境</label><select id="preview-scenario" value={scenario} disabled={busy} onChange={e=>reset(e.target.value as Scenario)}><option value="normal">一般待辦</option><option value="empty">沒有待辦</option><option value="failure">首次儲存失敗</option><option value="long">長文字與大量待辦</option></select><button type="button" disabled={busy} onClick={()=>reset(scenario)}>重設預覽</button></div></div>
  <div className={styles.shell}>
   <aside className={styles.sidebar} aria-label="工作台導覽提案">
    <PreviewLink calm={calm} className={styles.brand} href="/demo/workspace">Teacher Workspace<span>導師工作台</span></PreviewLink>
    <div className={styles.classroom}><span className={styles.classMark} aria-hidden="true">班</span><div><strong>{calm?'四年甲班':'四年甲班（示範）'}</strong><span>{calm?'115 學年・上學期':'115 學年度・上學期'}</span></div></div>
    <button type="button" className={styles.menuToggle} aria-expanded={menuOpen} aria-controls="workspace-preview-navigation" onClick={()=>setMenuOpen(value=>!value)}>{menuOpen?'收起功能導覽':'展開功能導覽'}</button>
    <div id="workspace-preview-navigation" className={styles.navBody} data-expanded={menuOpen}><nav aria-label="老師工作台"><PreviewLink calm={calm} className={styles.currentNav} href="/demo/workspace" aria-current="page">今日工作台<span aria-label={`${totals.all} 筆待辦`}>{totals.all}</span></PreviewLink><p className={styles.navHeading}>教學與學習</p>{(calm?[{href:'/workspace/contact-book',label:'聯絡簿'},{href:'/workspace/homework',label:'作業繳交'},{href:'/workspace/periodic-checks',label:'定期檢核'},{href:'/workspace/debts',label:'待完成清單'}]:shortcuts).map(link=><PreviewLink calm={calm} key={link.href} href={link.href}>{link.label}</PreviewLink>)}<p className={styles.navHeading}>班級生活</p><PreviewLink calm={calm} href="/workspace/attendance">出缺席</PreviewLink><PreviewLink calm={calm} href="/workspace/duty">值日與代班</PreviewLink><PreviewLink calm={calm} href="/workspace/calendar">行事曆</PreviewLink><PreviewLink calm={calm} href="/workspace/shop">商店與背包</PreviewLink></nav>
    <div className={styles.navBottom}><PreviewLink calm={calm} href="/workspace">班級與功能設定</PreviewLink><PreviewLink calm={calm} href="/guide">使用說明</PreviewLink><p>{calm?'連結前往虛構示範頁。':'功能連結會前往現行工作台。'}</p></div></div>
   </aside>
   <div className={styles.workspace}>
    <header className={styles.topbar}><span>四年甲班 <span className={styles.muted}>／ 今日工作台</span></span><PreviewLink calm={calm} href="/workspace/displays">教室大屏設定 ↗</PreviewLink></header>
    <main id="workspace-main" tabIndex={-1} className={styles.main}>
     <header className={styles.pageHeading}><div><p className={styles.eyebrow}>示範日期：12 月 2 日・星期三・第 14 週</p><h1>今天，從這裡開始</h1><p className={styles.muted}>先處理需要你確認的事，再回到班級日常。</p></div><PreviewLink calm={calm} className={styles.primaryLink} href="/workspace/contact-book">寫聯絡簿</PreviewLink></header>
     <div className={styles.layout}>
      <section className={styles.queue} aria-labelledby="queue-heading">
       <div className={styles.sectionHeading}><div><h2 id="queue-heading">需要你處理 <span className={styles.total}>{totals.all}</span></h2><p>待辦包含較早日期，依類型集中處理。</p></div></div>
       <div className={styles.filters} role="group" aria-label="篩選待辦類型">{([{kind:'all',title:'全部'},...groups.filter(g=>g.kind!=='cover')] as {kind:TaskKind|'all';title:string}[]).map(g=><button key={g.kind} type="button" aria-pressed={filter===g.kind} onClick={()=>setFilter(g.kind)}>{g.kind==='all'?'全部':g.title}<span>{totals[g.kind]}</span></button>)}</div>
       <div className={styles.feedback} role="status" aria-live="polite" aria-atomic="true">{message||(calm?'':'檢查每筆內容後再確認；沒有「全部核准」，避免誤操作。')}</div>
       {totals.all===0&&<div className={styles.empty}><span aria-hidden="true">✓</span><h3>目前沒有待確認事項</h3><p>可以登記出缺席，或開始準備今天的聯絡簿。</p><PreviewLink calm={calm} href="/workspace/attendance">前往出缺席</PreviewLink></div>}
       {groups.filter(g=>g.kind!=='cover'&&(filter==='all'||filter===g.kind)).map(group=>{
        const rows=tasks.filter(t=>t.kind===group.kind);if(!rows.length)return null;
        return <section key={group.kind} className={styles.taskGroup} aria-labelledby={`group-${group.kind}`}><div className={styles.groupHeading}><h3 id={`group-${group.kind}`}>{group.title}<span>{totals[group.kind]} 筆待處理</span></h3><PreviewLink calm={calm} href={group.kind==='homework'?'/workspace/homework':group.kind==='cover'?'/workspace/duty/covers':'/workspace/backpacks/requests'}>查看完整清單 ↗</PreviewLink></div><ul className={styles.taskList}>{rows.map(task=>{
         const saving=task.phase==='saving',done=task.phase==='done',error=task.phase==='error';
         return <li key={task.id} className={`${styles.task} ${done?styles.done:''}`}><div className={styles.student}><span className={styles.seat}>{task.seat}</span><div><strong>{task.student}</strong><span>{task.received}</span></div></div><div className={styles.taskContent}><h4>{task.title}</h4><p>{task.context}</p>{done?<p className={styles.success}>✓ {task.kind==='homework'?(task.decision==='completed'?'已確認完成':'已標記需訂正'):task.kind==='cover'?'已確認代班':'已核銷'}</p>:task.kind!=='homework'&&<label className={styles.confirm}><input type="checkbox" checked={!!verified[task.id]} disabled={saving} onChange={e=>setVerified(v=>({...v,[task.id]:e.target.checked}))}/>{task.kind==='cover'?'我已確認實際代班完成':'我已確認這一份獎品已使用'}</label>}{error&&<p id={`error-${task.id}`} role="alert" className={styles.error}>模擬儲存失敗，尚未變更。請重試，或稍後處理。</p>}</div><div className={styles.taskActions}>{task.kind==='homework'&&!done&&<div className={styles.decisionField}><label className={styles.controlLabel} htmlFor={`decision-${task.id}`}>檢查結果<span className={styles.srOnly}>：{task.student}・{task.title}</span></label><select id={`decision-${task.id}`} disabled={saving} value={task.decision} onChange={e=>decide(task.id,e.target.value as Decision)}><option value="completed">已完成</option><option value="correction">需要訂正</option></select></div>}<button type="button" className={styles.action} aria-busy={saving} aria-describedby={error?`error-${task.id}`:undefined} aria-label={`${error?'重試':group.action}：${task.student}・${task.title}`} disabled={saving||done||(task.kind!=='homework'&&!verified[task.id])} onClick={()=>submit(task)}>{saving?'儲存中…':done?'已處理':error?'重試':group.action}</button></div></li>;
        })}</ul></section>;
       })}
      </section>
      <aside className={styles.daySummary} aria-label="示範班級今日摘要"><div className={styles.summaryHeading}><h2>班級日常</h2><span>示範進度</span></div><section><div className={styles.summaryTitle}><h3>出缺席</h3><PreviewLink calm={calm} href="/workspace/attendance">登記</PreviewLink></div><p className={styles.attendance}><strong>14</strong>出席<span>／ 15 人</span></p><p>1 人請假・今日已確認</p></section><section><h3>今日任務</h3><p className={styles.summaryHint}>生活任務以出席人數計；作業不因請假自動免交。</p>{[{label:'上午打掃',value:12,total:14,result:'已完成'},{label:'抄聯絡簿',value:9,total:14,result:'已完成'},{label:'今日作業已交',value:12,total:15,result:'已交'}].map(item=><div key={item.label} className={styles.progressItem}><div><span>{item.label}</span><strong>{item.value} / {item.total}</strong></div><meter min={0} max={item.total} value={item.value} aria-label={`${item.label}，${item.total} 位學生中 ${item.value} 位${item.result}`}/></div>)}<PreviewLink calm={calm} href="/workspace/today">查看今日完整進度 ↗</PreviewLink></section><section><div className={styles.summaryTitle}><h3>今天的行事曆</h3><PreviewLink calm={calm} href="/workspace/calendar">月曆</PreviewLink></div><p>13:20　班級閱讀時間</p><p className={styles.muted}>此活動為預覽範例。</p></section><section className={styles.quickLinks}><h3>常用入口</h3><PreviewLink calm={calm} href="/workspace/homework">作業繳交 →</PreviewLink><PreviewLink calm={calm} href="/workspace/duty">值日與代班 →</PreviewLink><PreviewLink calm={calm} href="/workspace/backpacks/requests">獎品使用申請 →</PreviewLink></section></aside>
     </div>
     <footer className={styles.footer}>{calm?'舒適版視覺預覽 · 原有篩選與確認方式保留。':'操作架構提案・字體、顏色及分區仍可調整。這不是正式班級資料。'}</footer>
    </main>
   </div>
  </div>
 </div>;
}
