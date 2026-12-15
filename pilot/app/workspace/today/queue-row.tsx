'use client';
import {useActionState,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
import {Submit} from '../submit';
import {reviewWorkspaceTask,type ReviewResult} from './actions';
import {needsDeploymentRefresh} from '../../../lib/action-recovery';
import {queueGroups,type QueueTask} from '../../../lib/workspace-queue';
import {todayStyles as styles} from '../appearance';
export function QueueRow({task,classId,onDone,done=false}:{task:QueueTask;classId:string;onDone:(t:QueueTask)=>void;done?:boolean}){
 const router=useRouter(),request=useRef(task.request),[status,setStatus]=useState('completed'),[confirm,setConfirm]=useState(false),[note,setNote]=useState('已確認學生實際使用此份獎品。');
 const [refreshRequired,setRefreshRequired]=useState(false);
 const [result,action,pending]=useActionState(async(_prior:ReviewResult|null,form:FormData)=>{
  try{const next=await reviewWorkspaceTask(form);if(next.ok){onDone(task);router.refresh();}return next;}
  catch(error){const stale=needsDeploymentRefresh(error);setRefreshRequired(stale);return {ok:false,message:stale?'網站已更新。請重新載入並核對最後紀錄，再操作；不會自動重送。':'連線中斷，尚未確認儲存結果。選擇已保留；請先重新整理核對，或使用相同請求重試。'};}
 },null);
 const group=queueGroups.find(g=>g.kind===task.kind)!,fieldId=task.id.replaceAll(':','-');
 return <li className={`${styles.task} ${done?styles.done:''}`}>
  <div className={styles.student}><span className={styles.seat}>{task.seat}</span><div><strong>{task.studentName}</strong><span>{task.received}</span></div></div>
  <div className={styles.taskContent}><h4>{task.title}</h4><p>{task.context}</p>
   {done&&<p className={styles.success} role="status">✓ {result?.message??'本次操作已處理。'}</p>}
   {!task.canReview&&<p>{task.blockedReason} <Link href={task.kind==='cover'?'/workspace/duty/covers':'/workspace/settings'}>前往處理</Link></p>}
   {result&&!result.ok&&<div id={`error-${fieldId}`} className={styles.rowError} role="alert"><p>{result.message}</p>{result.auth?<Link href="/login">重新登入</Link>:<button type="button" onClick={()=>refreshRequired?window.location.reload():router.refresh()}>重新整理核對</button>}</div>}
  </div>
  {!done&&task.canReview&&<form action={action} className={`${styles.taskActions} ${task.kind!=='homework'?styles.reviewForm:''}`} aria-label={`${group.title}：${task.studentName}・${task.title}`} aria-describedby={result&&!result.ok?`error-${fieldId}`:undefined}>
   <input type="hidden" name="kind" value={task.kind}/><input type="hidden" name="class" value={classId}/><input type="hidden" name="entity" value={task.entity}/><input type="hidden" name="student" value={task.student}/><input type="hidden" name="request" value={request.current}/><input type="hidden" name="version" value={task.version??''}/><input type="hidden" name="stamp" value={task.stamp??''}/>
   {task.kind==='homework'?<div className={styles.decisionField}><label className={styles.controlLabel} htmlFor={`status-${fieldId}`}>檢查結果</label><select id={`status-${fieldId}`} name="status" value={status} disabled={pending} onChange={e=>setStatus(e.target.value)}><option value="completed">已完成</option><option value="correction">需要訂正</option></select></div>:<><label className={styles.confirm}><input name="confirm" value="yes" type="checkbox" checked={confirm} disabled={pending} required onChange={e=>setConfirm(e.target.checked)}/>{task.kind==='cover'?'我已確認實際代班完成':'我已確認這一份獎品已使用'}</label>{task.kind==='reward'&&<label className={styles.controlLabel}>核銷註記<input name="note" required maxLength={200} value={note} disabled={pending} onChange={e=>setNote(e.target.value)}/></label>}</>}
   <Submit ariaLabel={`${group.action}：${task.studentName}・${task.title}`} fontSize="var(--teacher-text-control)" pendingLabel="儲存中…" disabled={pending||refreshRequired||(task.kind!=='homework'&&!confirm)}>{result&&!result.ok&&!refreshRequired?'重試':group.action}</Submit>
  </form>}
 </li>;
}
