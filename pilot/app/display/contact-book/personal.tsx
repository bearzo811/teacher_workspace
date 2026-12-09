'use client';
import React,{useRef,useState} from 'react';
import {routineProgress} from '../../../lib/routines';
import {isHandedIn,validHomeworkStatus} from '../../../lib/homework';
import {updateContactCheck,updateContactChecks,type ContactCheckInput} from './actions';
import type {ContactSnapshot,ContactParams} from './view';
export function ContactPersonal({data,student,preview=false,simulate=false,canRoutine,canHomework,coverAutomatic=true,params={}}:{data:ContactSnapshot;student:string|null;preview?:boolean;simulate?:boolean;canRoutine:boolean;canHomework:boolean;coverAutomatic?:boolean;params?:ContactParams}){
 const [saved,setSaved]=useState<Record<string,boolean>>({}),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(''),[partial,setPartial]=useState(false),[chosen,setChosen]=useState<string[]>([]),[page,setPage]=useState(0);
 const requests=useRef(new Map<string,string>()),lock=useRef(false);
 const selected=data.students.find(s=>s.id===student),isReturn=!!data.return_label;
 const tasks=isReturn?[{id:'morning_cleaning',name:'上午打掃'},{id:'summer_homework_submitted',name:'交暑假作業'}]:[{id:'morning_cleaning',name:'上午打掃'},{id:'contact_book_copied',name:'抄聯絡簿'}];
 const absent=(id:string)=>data.attendance.some(a=>a.student_id===id&&a.absent);
 const key=(kind:string,id:string,target:string)=>`${data.day}:${kind}:${id}:${target}`;
 const routineDone=(id:string,target:string)=>saved[key('routine',id,target)]||(isReturn?data.return_checks:data.routine_checks).some(c=>c.student_id===id&&c.task_key===target&&c.completed);
 const handed=(id:string,target:string)=>{const status=data.homework_checks.find(c=>c.student_id===id&&c.assignment_id===target)?.status??'missing';return saved[key('homework',id,target)]||validHomeworkStatus(status)&&isHandedIn(status);};
 const missing=selected?data.due.filter(a=>!handed(selected.id,a.id)):[];
 const present=data.students.filter(s=>!absent(s.id)),notHanded=present.filter(s=>data.due.some(a=>!handed(s.id,a.id)));
 async function save(kind:'routine'|'homework',targets:string[]){
  if(!selected||absent(selected.id)||lock.current||preview&&!simulate||!targets.length)return;
  const id=selected.id;lock.current=true;setBusy(true);setError('');setMessage('');
  const inputs:ContactCheckInput[]=targets.map(target=>{const k=key(kind,id,target);if(!requests.current.has(k))requests.current.set(k,crypto.randomUUID());return {kind,student:id,target,request:requests.current.get(k)!,day:data.day};});
  try{
   const results=simulate?inputs.map(i=>({target:i.target,ok:true,message:undefined})):kind==='routine'?[{target:targets[0],...await updateContactCheck(inputs[0])}]:await updateContactChecks(inputs);
   const committed=results.filter(r=>r.ok).map(r=>r.target);setSaved(old=>({...old,...Object.fromEntries(committed.map(target=>[key(kind,id,target),true]))}));
   if(committed.length===targets.length){setMessage(kind==='homework'?`✓ ${committed.length} 項已交，等老師檢查`:'✓ 已登記完成');setPartial(false);setChosen([]);setPage(0);}
   else{setChosen(old=>old.filter(target=>!committed.includes(target)));setError(`${committed.length?`已登記 ${committed.length} 項。`:''}${results.find(r=>!r.ok)?.message??'其餘項目未確認，請重試。'}`);}
  }catch{setError('尚未確認是否成功，請再按同一項重試。');}
  finally{lock.current=false;setBusy(false);}
 }
 const count=Math.ceil(data.due.length/4),currentPage=Math.min(page,Math.max(0,count-1));
 const progressChecks=(isReturn?data.return_checks:data.routine_checks).concat(data.students.flatMap(s=>tasks.filter(t=>routineDone(s.id,t.id)).map(t=>({student_id:s.id,task_key:t.id,completed:true}))));
 return <div className="contactRight">
 <section aria-label="今日全班進度" className="contactProgress"><h2>今日進度</h2>{data.routines_enabled&&(data.school_day||isReturn)&&tasks.map(t=>{const progress=routineProgress(data.students,progressChecks,data.attendance,t.id);return <article key={t.id}><header>{t.name}<strong>{progress.completed}／{progress.total}</strong></header><div className="contactTrack"><span style={{width:`${progress.total?progress.completed/progress.total*100:0}%`}}/></div><p>{progress.missing.length?`未完成：${progress.missing.map(s=>s.name).join('、')}`:progress.total?'全部完成':'今天沒有需登記的出席學生'}</p></article>;})}{data.homework_enabled&&<article><header>作業已交<strong>{present.length-notHanded.length}／{present.length}</strong></header><div className="contactTrack"><span style={{width:`${present.length?(present.length-notHanded.length)/present.length*100:0}%`}}/></div><p>{!data.due.length?'今天沒有應繳作業。':notHanded.length?`未交：${notHanded.map(s=>s.name).join('、')}`:present.length?'全班已交':'今天沒有需繳交的出席學生。'}</p></article>}</section>
 {selected&&<section className="contactPersonal" aria-label="個人完成與繳交"><h2>{selected.seat} 號 {selected.name}{absent(selected.id)&&<small>今天請假</small>}</h2>
 {params.notice==='cover'&&<p>{coverAutomatic?'已接下代班，完成後請勾選中午打掃。':'已接下代班，完成後請老師確認。'}</p>}
 {partial?<><div className="contactPartial" aria-label="選擇已交的作業">{data.due.slice(currentPage*4,currentPage*4+4).map(a=>{const done=handed(selected.id,a.id);return <label key={a.id}><input type="checkbox" checked={done||chosen.includes(a.id)} disabled={done||busy||absent(selected.id)||preview&&!simulate} onChange={e=>setChosen(old=>e.target.checked?[...old,a.id]:old.filter(id=>id!==a.id))}/><span>{a.name} {a.content}{done&&<small>已交</small>}</span></label>;})}</div><div className="contactPartialFooter"><button disabled={busy} onClick={()=>setPartial(false)}>返回</button>{count>1&&<div className="contactPager"><button aria-label="上一頁作業" disabled={busy||currentPage===0} onClick={()=>setPage(p=>p-1)}>上一頁</button><span>{currentPage+1}／{count}</span><button aria-label="下一頁作業" disabled={busy||currentPage>=count-1} onClick={()=>setPage(p=>p+1)}>下一頁</button></div>}<button className="contactPrimary" data-display-write="true" aria-busy={busy} disabled={busy||!chosen.length||preview&&!simulate} onClick={()=>void save('homework',chosen.filter(id=>missing.some(a=>a.id===id)))}>{busy?'登記中…':`登記已交（${chosen.length}）`}</button></div></>:<>
 {data.routines_enabled&&(data.school_day||isReturn)&&<div className="contactRoutines">{tasks.map(t=>{const done=routineDone(selected.id,t.id),unavailable=t.id==='contact_book_copied'&&!data.contact_exists;return <button key={t.id} className={done?'contactDone':''} data-display-write="true" aria-busy={busy} disabled={done||busy||absent(selected.id)||unavailable||!canRoutine||preview&&!simulate} onClick={()=>void save('routine',[t.id])}>{done?'✓ ':''}{t.name}{(absent(selected.id)||unavailable||!canRoutine)&&<small>{absent(selected.id)?'今天請假':unavailable?'尚未建立聯絡簿':'尚未開放'}</small>}</button>;})}</div>}
 {data.homework_enabled&&<><button className={`contactAll ${!missing.length&&data.due.length?'contactDone':''}`} data-display-write="true" aria-busy={busy} disabled={busy||!missing.length||absent(selected.id)||!canHomework||!data.school_day||preview&&!simulate} onClick={()=>void save('homework',missing.map(a=>a.id))}>{busy?'登記中…':!data.due.length?'今天沒有應繳作業':!missing.length?'✓ 今天作業已交':'今天作業都交了'}<small>{absent(selected.id)?'今天請假，無須登記':!missing.length&&data.due.length?'已登記繳交':!canHomework?'尚未開放自行繳交':missing.length?`${missing.length} 項尚未登記`:''}</small></button>{!!missing.length&&!absent(selected.id)&&canHomework&&data.school_day&&<button className="contactSecondary" disabled={busy||preview&&!simulate} onClick={()=>{setPartial(true);setPage(0);}}>我只交了一部分</button>}</>}
 </>}
 <p className="contactFeedback" role={error?'alert':'status'} style={{color:error?'#fda4af':'#a6e8ca'}}>{error||message||params.error&&'未能登記，請重新整理或請老師協助。'||''}</p>
 </section>}
 </div>;
}
