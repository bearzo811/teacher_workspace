'use client';
import {WorkspaceIcon} from '../workspace-icon';
import {useEffect,useState,useRef} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
import {queueGroups,queueHref,type QueueGroup,type QueueKind,type QueueTask} from '../../../lib/workspace-queue';
import {QueueRow} from './queue-row';
import {todayStyles as styles} from '../appearance';
const source=(kind:QueueKind)=>kind==='homework'?'/workspace/homework':kind==='cover'?'/workspace/duty/covers':'/workspace/backpacks/requests';
export function WorkspaceQueue({groups,classId,params}:{groups:QueueGroup[];classId:string;params:Record<string,string|undefined>}){
 const router=useRouter();
 const [filter,setFilter]=useState<QueueKind|'all'>(()=>queueGroups.some(g=>g.kind===params.filter)?params.filter as QueueKind:'all');
 useEffect(()=>{setFilter(queueGroups.some(g=>g.kind===params.filter)?params.filter as QueueKind:'all');},[params.filter]);
 const [dismissed,setDismissed]=useState<Set<string>>(new Set()),timers=useRef<ReturnType<typeof setTimeout>[]>([]);
 useEffect(()=>()=>timers.current.forEach(clearTimeout),[]);
 const [completed,setCompleted]=useState<QueueTask[]>([]),[announcement,setAnnouncement]=useState('');
 const chooseFilter=(next:QueueKind|'all')=>{setFilter(next);const query=new URLSearchParams();for(const key of ['day','homeworkPage','coverPage','rewardPage'])if(params[key])query.set(key,params[key]!);if(next!=='all')query.set('filter',next);router.replace('/workspace/today'+(query.size?'?'+query:''),{scroll:false});};
 const visible=groups.filter(g=>g.enabled),failed=visible.some(g=>g.error),doneKey=(t:QueueTask)=>`${t.id}:${t.revision}`;
 const done=new Set(completed.map(doneKey));
 const count=(g:QueueGroup)=>Math.max(0,g.total-g.tasks.filter(t=>done.has(doneKey(t))).length);
 const currentFilter=filter==='all'||visible.some(g=>g.kind===filter)?filter:'all';
 const total=visible.reduce((n,g)=>n+count(g),0);
 const onDone=(t:QueueTask)=>{setCompleted(current=>current.some(p=>doneKey(p)===doneKey(t))?current:[...current,t].slice(-36));setAnnouncement('已儲存');timers.current.push(setTimeout(()=>{setDismissed(old=>new Set(old).add(doneKey(t)));setAnnouncement('');},2000));};
 return <section className={styles.queue} aria-labelledby="queue-heading">
  <div className={styles.sectionHeading}><h2 id="queue-heading">需要你處理 <span className={styles.total}>{failed?'部分未載入':total}</span></h2><p>目前待確認項目，包含較早日期；不隨右側日期回溯。</p></div>
  <div className={styles.filters} role="group" aria-label="篩選待辦類型"><button type="button" aria-pressed={currentFilter==='all'} onClick={()=>chooseFilter('all')}>全部 <span>{failed?'—':total}</span></button>{visible.map(g=><button type="button" key={g.kind} aria-pressed={currentFilter===g.kind} onClick={()=>chooseFilter(g.kind)}>{queueGroups.find(x=>x.kind===g.kind)!.title}<span>{g.error?'—':count(g)}</span></button>)}</div>
  <div className={styles.feedback} role="status" aria-live="polite" aria-atomic="true">{announcement}</div>
  {!visible.length&&<div className={styles.empty}><h3>尚未開啟待辦相關功能</h3><p>可到班級設定選擇需要的模組。</p><Link href="/workspace/settings">設定班級功能</Link></div>}
  {visible.length>0&&!failed&&total===0&&<div className={styles.empty}><span aria-hidden="true">✓</span><h3>目前沒有待確認事項</h3><p>可以登記出缺席，或準備今天的聯絡簿。</p></div>}
  {visible.filter(g=>(currentFilter==='all'||currentFilter===g.kind)&&(g.error||count(g)>0||completed.some(t=>t.kind===g.kind&&!dismissed.has(doneKey(t))))).map(g=>{
   const sameKind=completed.filter(t=>t.kind===g.kind&&!g.tasks.some(v=>v.id===t.id&&v.revision!==t.revision));
   const rows=[...g.tasks,...sameKind.filter(t=>!g.tasks.some(v=>doneKey(v)===doneKey(t)))].filter(t=>!dismissed.has(doneKey(t)));
   return <section key={g.kind} className={styles.taskGroup} aria-labelledby={`group-${g.kind}`}><div className={styles.groupHeading}><h3 id={`group-${g.kind}`}>{queueGroups.find(x=>x.kind===g.kind)!.title}<span>{g.error?'暫時無法確認數量':`${count(g)} 筆待處理`}</span></h3><Link href={source(g.kind)}>前往專頁 <WorkspaceIcon name="external"/></Link></div>
    {g.error?<p role="alert" className={styles.groupMessage}>這類待辦未能完整載入，暫不顯示數量或操作。請重新整理，或到專頁確認。</p>:<>{rows.length?<ul className={styles.taskList}>{rows.map(t=><QueueRow key={doneKey(t)} task={t} classId={classId} done={done.has(doneKey(t))} onDone={onDone}/>)}</ul>:<p className={styles.groupMessage}>{g.total===0?'這類目前沒有待辦。':'此頁沒有項目，請返回上一頁。'}</p>}
    {(g.page>1||g.total>12)&&<nav className={styles.pagination} aria-label={`${g.kind}待辦分頁`}><span>第 {g.page}／{Math.max(1,Math.ceil(g.total/12))} 頁 · 共 {g.total} 筆</span>{g.page>1&&<Link href={queueHref({...params,filter:currentFilter},g.kind,g.page-1)}>上一頁</Link>}{g.page*12<g.total&&<Link href={queueHref({...params,filter:currentFilter},g.kind,g.page+1)}>下一頁</Link>}</nav>}</>}
   </section>;
  })}
 </section>;
}
