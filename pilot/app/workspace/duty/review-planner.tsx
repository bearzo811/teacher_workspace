'use client';
import React,{useMemo,useRef,useState,useEffect} from 'react';
import {parseDutyJobs,type DutyJob,type DutyStudent,type DutyHistory,type DutyAssignment} from '../../../lib/duty';
import {type Term,type DayOverride} from '../../../lib/calendar';
import {publishDuty} from './actions';
import {swapDutyDraft,assignDutyDraft,dutyDraftLoads} from '../../../lib/duty-swap';
import {Submit} from '../submit';
import {dutyFrequencies,frequencyFromJobs,planRotatingDuty,simpleDutyJobs,rotationIndexes,type DutyFrequency} from '../../../lib/duty-rotation';
import {WorkSettings} from './work-settings';
import styles from './review.module.css';
export type DutyContext={term:Term;revision:number;jobs:DutyJob[];starts_on:string;students:DutyStudent[];overrides:DayOverride[];history:DutyHistory[]};
export function DutyPlannerReview({classroom,context,request,preview=false,initialSchedule,simulateFailure=false}:{classroom:string;context:DutyContext;request:string;preview?:boolean;initialSchedule?:DutyAssignment[];simulateFailure?:boolean}){
 const [stage,setStage]=useState<1|2|3>(initialSchedule?3:1),[jobs,setJobs]=useState<DutyJob[]>(context.jobs),[month,setMonth]=useState(context.starts_on.slice(0,7));
 const [frequency,setFrequency]=useState<DutyFrequency>(()=>frequencyFromJobs(context.jobs));
 const normalized=useMemo(()=>initialSchedule?parseDutyJobs(jobs)??[]:simpleDutyJobs(jobs,frequency),[jobs,frequency,initialSchedule]);
 const base=useMemo(()=>initialSchedule?{days:Array.from(new Set(initialSchedule.map(row=>row.day))),assignments:initialSchedule,issues:[]}:planRotatingDuty({...context.term,start_date:context.starts_on},context.overrides,context.students,normalized,frequency,context.history),[context,normalized,initialSchedule,frequency]);
 const [draft,setDraft]=useState<{base:typeof base;rows:DutyAssignment[];count:number}|null>(null),[selection,setSelection]=useState<{base:typeof base;index:number}|null>(null),[swapError,setSwapError]=useState(''),[targetStudent,setTargetStudent]=useState(''),[notice,setNotice]=useState('');
 const [simulating,setSimulating]=useState(false),[simulated,setSimulated]=useState(false),[submitError,setSubmitError]=useState('');const heading=useRef<HTMLHeadingElement>(null),priorStage=useRef(stage);
 useEffect(()=>{if(priorStage.current!==stage){heading.current?.focus();priorStage.current=stage;}},[stage]);
 const assignments=draft?.base===base?draft.rows:base.assignments,selected=selection?.base===base?selection.index:null;
 const managedRotation=!initialSchedule||context.jobs.every(job=>job.group===`值日：${dutyFrequencies.find(item=>item.id===frequency)!.name}`);
 const loads=useMemo(()=>dutyDraftLoads(assignments,normalized,context.students,context.history),[assignments,normalized,context]);
 const unchanged=!!initialSchedule&&assignments.every((row,i)=>row.student_id===initialSchedule[i]?.student_id);
 const months=Array.from(new Set(base.days.map(day=>day.slice(0,7)))),shownMonth=months.includes(month)?month:months[0];
 const columns=normalized.flatMap(job=>Array.from({length:job.slots},(_,i)=>({job,slot:i+1})));
 const slotIndexes=useMemo(()=>new Map(assignments.map((row,index)=>[`${row.day}:${row.job_id}:${row.slot}`,index])),[assignments]);
 function clearSelection(){setSelection(null);setTargetStudent('');setSwapError('');}
 function choose(index:number){setSwapError('');setTargetStudent('');setNotice('');if(selected===null){setSelection({base,index});return;}if(selected===index){clearSelection();return;}
  let rows=assignments;
  const indexes=!managedRotation?[selected]:rotationIndexes(assignments,selected,frequency);
  if(!indexes.some(i=>assignments[i].day===assignments[index].day)){setSwapError('請選同一輪的另一位學生。');return;}
  for(const first of indexes){const second=assignments.findIndex(row=>row.day===assignments[first].day&&row.job_id===assignments[index].job_id&&row.slot===assignments[index].slot);const result=swapDutyDraft(rows,normalized,first,second);if(result.error){setSwapError(result.error);return;}rows=result.assignments!;}
  setSimulated(false);setDraft({base,rows,count:(draft?.base===base?draft.count:0)+1});clearSelection();setNotice('已交換，發布後生效。');}

 const eligible=useMemo(()=>{if(selected===null)return [];const row=assignments[selected],job=normalized.find(item=>item.id===row.job_id);if(!job)return [];
 return context.students.filter(student=>student.id!==row.student_id&&assignments.filter(other=>other.day===row.day&&other.student_id===student.id).every(other=>{const otherJob=normalized.find(item=>item.id===other.job_id);return otherJob&&!job.exclusive&&!otherJob.exclusive&&otherJob.group!==job.group;}));},[selected,assignments,normalized,context.students]);
 function assign(){if(selected===null)return;let rows=assignments;for(const index of !managedRotation?[selected]:rotationIndexes(assignments,selected,frequency)){const result=assignDutyDraft(rows,normalized,context.students,index,targetStudent);if(result.error){setSwapError(result.error);return;}rows=result.assignments!;}setSimulated(false);setDraft({base,rows,count:(draft?.base===base?draft.count:0)+1});clearSelection();setNotice('已換人，發布後生效。');}
 if(stage===1)return <WorkSettings jobs={jobs} students={context.students.length} onChange={next=>{setJobs(next);setSimulated(false);}} onContinue={()=>setStage(2)}/>;
 if(stage===2)return <section className={styles.settings}><h2 ref={heading} tabIndex={-1}>2. 多久換一次？</h2><div className={styles.frequencyOptions}>{dutyFrequencies.map(item=><label key={item.id}><input type="radio" name="frequency" checked={frequency===item.id} onChange={()=>setFrequency(item.id)}/>{item.name}</label>)}</div><div className={styles.footer}><button type="button" onClick={()=>setStage(1)}>上一步</button><button type="button" className={styles.primary} onClick={()=>setStage(3)}>產生班表</button></div></section>;
 const selectedRow=selected!==null?assignments[selected]:null;
 return <section className={styles.planner}><h2 ref={heading} tabIndex={-1}>3. 看班表</h2>
 {!simulated?<><div className={styles.reviewToolbar}>{!initialSchedule&&<button type="button" onClick={()=>{clearSelection();setStage(1);}}>改工作</button>}<span>{context.starts_on}～{context.term.end_date} · {context.students.length} 位學生</span>{!initialSchedule&&<button type="button" onClick={()=>setStage(2)}>改輪替頻率</button>}</div>
 {initialSchedule&&<p className={styles.description}>要改工作內容，請切換「重新輪排」。</p>}
 {base.issues.length?<div role="alert" className={styles.error}>{base.issues.map(issue=><p key={issue}>{issue}</p>)}</div>:<>
 <div className={styles.reviewToolbar}><label>月份 <select value={shownMonth??''} onChange={event=>setMonth(event.target.value)}>{months.map(value=><option key={value}>{value}</option>)}</select></label><span>點兩個姓名，交換整組工作。</span></div>
 {selectedRow&&<div className={styles.selection}><p role="status">已選 {selectedRow.day}・{normalized.find(job=>job.id===selectedRow.job_id)?.name}・{context.students.find(student=>student.id===selectedRow.student_id)?.name}。再點另一人交換。</p><div className={styles.reviewToolbar}><label>或指定負責人 <select value={targetStudent} onChange={event=>setTargetStudent(event.target.value)}><option value="">選擇學生</option>{eligible.map(student=><option key={student.id} value={student.id}>{student.seat} {student.name}</option>)}</select></label><button type="button" disabled={!eligible.some(student=>student.id===targetStudent)} onClick={assign}>套用</button><button type="button" onClick={clearSelection}>取消選取</button></div></div>}
 {swapError&&<p role="alert" className={styles.error}>{swapError}</p>}<p className={styles.description} role="status">{notice|| (simulated?'已模擬發布，重整後清除。':'草稿，尚未發布。')}</p>
 <div className={styles.scheduleScroll} role="region" aria-label={`每月輪值表，可捲動`} tabIndex={0}><table className={styles.schedule}><caption className={styles.screenReader}>{shownMonth}，日期為列、工作為欄，點兩格交換負責人。</caption><thead><tr><th scope="col">日期</th>{columns.map(({job,slot})=><th key={`${job.id}:${slot}`} scope="col">{job.name}{job.slots>1&&<small>名額 {slot}</small>}</th>)}</tr></thead><tbody>{base.days.filter(day=>day.startsWith(shownMonth)).map(day=><tr key={day}><th scope="row">{day.slice(5)}</th>{columns.map(({job,slot})=>{const index=slotIndexes.get(`${day}:${job.id}:${slot}`),row=index===undefined?undefined:assignments[index],student=context.students.find(item=>item.id===row?.student_id);return <td key={`${job.id}:${slot}`}>{row&&index!==undefined?<button type="button" aria-pressed={selected===index} aria-label={`${day} ${job.group} ${job.name}${job.slots>1?`名額 ${slot}`:''}，${student?.name??'名冊已更新'}`} onClick={()=>choose(index)}>{student?.name??'名冊已更新'}</button>:'尚未排定'}</td>;})}</tr>)}</tbody></table></div>
 {frequency==='term'&&context.students.some(student=>!assignments.some(row=>row.student_id===student.id))&&<p className={styles.description}>本期未分配：{context.students.filter(student=>!assignments.some(row=>row.student_id===student.id)).map(student=>student.name).join('、')}</p>}<details className={styles.help}><summary>分配明細</summary><p>交換後，請檢查每人的工作量。</p><p>{draft?.base===base?`已手動調整 ${draft.count} 次。`:'尚無手動調整。'}</p><button type="button" disabled={draft?.base!==base} onClick={()=>{setSimulated(false);setDraft(null);clearSelection();setNotice('已還原調整。');}}>還原調整</button><ul>{loads.map(load=><li key={load.student_id}>{context.students.find(student=>student.id===load.student_id)?.name}：{normalized.map(job=>`${job.name} ${load.counts[job.id]??0} 次`).join('、')}</li>)}</ul></details>
 {unchanged&&<p className={styles.description}>班表沒有變動，不需再發布。</p>}</>}
 </>:<div className={styles.publishSummary}><p role="status">模擬發布成功，未更動真實班級。</p><button type="button" onClick={()=>setSimulated(false)}>查看模擬班表</button></div>}
 {!simulated&&<>

 <form action={preview?undefined:publishDuty} onSubmit={preview?event=>{event.preventDefault();if(simulating)return;setSimulating(true);setSubmitError('');setTimeout(()=>{setSimulating(false);if(simulateFailure)setSubmitError('模擬發布失敗。草稿保留，可重試。');else setSimulated(true);},350);}:undefined}>
 <input type="hidden" name="class" value={classroom}/><input type="hidden" name="term" value={context.term.id}/><input type="hidden" name="from" value={context.starts_on}/><input type="hidden" name="source" value={initialSchedule?'published':'auto'}/><input type="hidden" name="revision" value={context.revision}/><input type="hidden" name="request" value={request}/><input type="hidden" name="jobs" value={JSON.stringify(normalized)}/><input type="hidden" name="schedule" value={JSON.stringify(assignments)}/><input type="hidden" name="roster" value={JSON.stringify(context.students)}/>
 <fieldset className={styles.confirm} disabled={!!base.issues.length||unchanged||simulating}><legend className={styles.screenReader}>確認發布值日表</legend><label><input type="checkbox" name="confirm" value="yes" required/>確認套用這份班表。</label><div className={styles.footer}><span>{!managedRotation?'沿用班表':dutyFrequencies.find(item=>item.id===frequency)?.name}</span>{preview?<button className={styles.primary} type="submit">模擬發布</button>:<Submit>發布值日表</Submit>}</div></fieldset>{simulating&&<p role="status">模擬發布中…</p>}{submitError&&<p className={styles.error} role="alert">{submitError}</p>}</form></>}
 </section>;
}
