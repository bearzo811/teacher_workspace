'use client';
import React,{useRef,useState} from 'react';
import {routineProgress} from '../../../lib/routines';
import {isHandedIn,validHomeworkStatus} from '../../../lib/homework';
import {updateContactCheck,updateContactChecks,toggleContactTask,undoContactHomework,type ContactCheckInput} from './actions';
import type {ContactSnapshot,ContactParams} from './view';
export function ContactPersonal({data,student,preview=false,simulate=false,canRoutine,canHomework,canUndo=false,coverAutomatic=true,params={}}:{data:ContactSnapshot;student:string|null;preview?:boolean;simulate?:boolean;canRoutine:boolean;canHomework:boolean;canUndo?:boolean;coverAutomatic?:boolean;params?:ContactParams}){
 const [saved,setSaved]=useState<Record<string,boolean>>({}),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(''),[partial,setPartial]=useState(false),[chosen,setChosen]=useState<string[]>([]),[page,setPage]=useState(0);
 const [undoable,setUndoable]=useState<Record<string,string>>(()=>Object.fromEntries((data.undo_submissions??[]).filter(r=>data.due.some(a=>a.id===r.assignment_id)).map(r=>[r.assignment_id,r.request])));
 const revisions=useRef(new Map<string,string|null>());
 const requests=useRef(new Map<string,string>()),lock=useRef(false);
 canUndo=canUndo||simulate;
 const selected=data.students.find(s=>s.id===student),isReturn=!!data.return_label;
 const tasks=isReturn?[{id:'morning_cleaning',name:'上午打掃'},{id:'summer_homework_submitted',name:'交暑假作業'}]:[{id:'morning_cleaning',name:'上午打掃'},{id:'contact_book_copied',name:'抄聯絡簿'}];
 const absent=(id:string)=>data.attendance.some(a=>a.student_id===id&&a.absent);
 const key=(kind:string,id:string,target:string)=>`${data.day}:${kind}:${id}:${target}`;
 const routineDone=(id:string,target:string)=>saved[key('routine',id,target)]??(isReturn?data.return_checks:data.routine_checks).some(c=>c.student_id===id&&c.task_key===target&&c.completed);
 const handed=(id:string,target:string)=>{const status=data.homework_checks.find(c=>c.student_id===id&&c.assignment_id===target)?.status??'missing';return saved[key('homework',id,target)]??(validHomeworkStatus(status)&&isHandedIn(status));};
 const missing=selected?data.due.filter(a=>!handed(selected.id,a.id)):[];
 const present=data.students.filter(s=>!absent(s.id)),notHanded=present.filter(s=>data.due.some(a=>!handed(s.id,a.id)));
 async function save(kind:'routine'|'homework',targets:string[]){
  if(!selected||absent(selected.id)||lock.current||preview&&!simulate||!targets.length)return;
  const id=selected.id;lock.current=true;setBusy(true);setError('');setMessage('');
  const desired=kind==='routine'?!routineDone(id,targets[0]):true;
  const revision=kind==='routine'?(revisions.current.has(targets[0])?revisions.current.get(targets[0])!:(isReturn?data.return_checks:data.routine_checks).find(c=>c.student_id===id&&c.task_key===targets[0])?.updated_at??null):null;
  const inputs:ContactCheckInput[]=targets.map(target=>{const k=key(kind,id,target)+(kind==='routine'?`:${desired}:${revision}`:'');if(!requests.current.has(k))requests.current.set(k,crypto.randomUUID());return {kind,student:id,target,request:requests.current.get(k)!,day:data.day};});
  try{
   const results=simulate?inputs.map(i=>({target:i.target,ok:true,message:undefined})):kind==='routine'?[{target:targets[0],...(canUndo?await toggleContactTask({...inputs[0],completed:desired,expected:!desired,revision}):await updateContactCheck(inputs[0]))}]:await updateContactChecks(inputs);
   if(kind==='routine'&&results[0]?.ok){const changed=results[0] as {revision?:string};revisions.current.set(targets[0],changed.revision??new Date().toISOString());}
   const committed=results.filter(r=>r.ok).map(r=>r.target);setSaved(old=>({...old,...Object.fromEntries(committed.map(target=>[key(kind,id,target),desired]))}));
   if(kind==='homework'&&committed.length)setUndoable(old=>({...old,...Object.fromEntries(inputs.filter(i=>committed.includes(i.target)).map(i=>[i.target,i.request]))}));
   if(committed.length===targets.length){setMessage(kind==='homework'?`✓ ${committed.length} 項已交，等老師檢查`:desired?'✓ 已登記完成':'已取消勾選，獎勵已同步調整');setPartial(false);setChosen([]);setPage(0);}
   else{setChosen(old=>old.filter(target=>!committed.includes(target)));setError(`${committed.length?`已登記 ${committed.length} 項。`:''}${results.find(r=>!r.ok)?.message??'其餘項目未確認，請重試。'}`);}
  }catch{setError('尚未確認是否成功，請再按同一項重試。');}
  finally{lock.current=false;setBusy(false);}
 }
 async function undoHomework(targets:string[]){
  if(!selected||lock.current||preview&&!simulate||absent(selected.id))return;
  lock.current=true;setBusy(true);setError('');setMessage('');
  try{const input=targets.filter(t=>undoable[t]).map(target=>({target,request:undoable[target]}));
   const result=simulate?input.map(r=>({target:r.target,ok:true,protected:false,message:undefined})):await undoContactHomework({student:selected.id,day:data.day,requests:input});
   const reverted=result.filter(r=>r.ok).map(r=>r.target),protectedItems=result.filter(r=>r.protected).map(r=>r.target);
   setSaved(old=>({...old,...Object.fromEntries(reverted.map(target=>[key('homework',selected.id,target),false]))}));
   setUndoable(old=>Object.fromEntries(Object.entries(old).filter(([target])=>!reverted.includes(target)&&!protectedItems.includes(target))));
   reverted.forEach(target=>requests.current.delete(key('homework',selected.id,target)));
   setMessage(protectedItems.length?'已保留老師更新的項目，請重新整理查看。':`已取消 ${reverted.length} 項登記`);
   if(result.some(r=>!r.ok&&!r.protected))setError(result.find(r=>r.message)?.message??'部分項目未確認，請重試。');
  }catch{setError('尚未確認取消結果，請重試。');}finally{lock.current=false;setBusy(false);}
 }
 const count=Math.ceil(data.due.length/4),currentPage=Math.min(page,Math.max(0,count-1));
 const progressChecks=data.students.flatMap(s=>tasks.map(t=>({student_id:s.id,task_key:t.id,completed:routineDone(s.id,t.id)})));
 return <div className="contactRight">
 {!selected&&<section aria-label="今日全班進度" tabIndex={0} className="contactProgress"><h2>今日進度</h2>{data.routines_enabled&&(data.school_day||isReturn)&&tasks.map(t=>{const progress=routineProgress(data.students,progressChecks,data.attendance,t.id);return <article key={t.id}><header>{t.name}<strong>{progress.completed}／{progress.total}</strong></header><div className="contactTrack"><span style={{width:`${progress.total?progress.completed/progress.total*100:0}%`}}/></div><p>{progress.missing.length?`未完成：${progress.missing.map(s=>s.name).join('、')}`:progress.total?'全部完成':'今天沒有需登記的出席學生'}</p></article>;})}{data.homework_enabled&&<article><header>作業已交<strong>{present.length-notHanded.length}／{present.length}</strong></header><div className="contactTrack"><span style={{width:`${present.length?(present.length-notHanded.length)/present.length*100:0}%`}}/></div><p>{!data.due.length?'今天沒有應繳作業。':notHanded.length?`未交：${notHanded.map(s=>s.name).join('、')}`:present.length?'全班已交':'今天沒有需繳交的出席學生。'}</p></article>}</section>}
 {selected&&<section className="contactPersonal" aria-label="個人完成與繳交"><h2>{selected.seat} 號 {selected.name}{absent(selected.id)&&<small>今天請假</small>}</h2>
 {params.notice==='cover'&&<p>{coverAutomatic?'已接下代班，完成後請勾選中午打掃。':'已接下代班，完成後請老師確認。'}</p>}
 <div className="contactPersonalMain">
 {partial?<><div className="contactPartial" aria-label="選擇已交的作業">{data.due.slice(currentPage*4,currentPage*4+4).map(a=>{const done=handed(selected.id,a.id);return <div key={a.id} className="contactWorkRow"><label><input type="checkbox" checked={done||chosen.includes(a.id)} disabled={done&&!canUndo||busy||absent(selected.id)||preview&&!simulate} onChange={e=>setChosen(old=>e.target.checked?[...old,a.id]:old.filter(id=>id!==a.id))}/><span>{a.name} {a.content}{done&&<small>已交</small>}</span></label>{canUndo&&done&&undoable[a.id]&&<button disabled={busy||absent(selected.id)||preview&&!simulate} onClick={()=>void undoHomework([a.id])}>取消登記</button>}</div>;})}</div><div className="contactPartialFooter"><button disabled={busy} onClick={()=>setPartial(false)}>返回</button>{count>1&&<div className="contactPager"><button aria-label="上一頁作業" disabled={busy||currentPage===0} onClick={()=>setPage(p=>p-1)}>上一頁</button><span>{currentPage+1}／{count}</span><button aria-label="下一頁作業" disabled={busy||currentPage>=count-1} onClick={()=>setPage(p=>p+1)}>下一頁</button></div>}<button className="contactPrimary" data-display-write="true" aria-busy={busy} disabled={busy||!chosen.length||preview&&!simulate} onClick={()=>void save('homework',chosen.filter(id=>missing.some(a=>a.id===id)))}>{busy?'登記中…':`登記已交（${chosen.length}）`}</button></div></>:<>
 {data.routines_enabled&&(data.school_day||isReturn)&&<div className="contactRoutines">{tasks.map(t=>{const done=routineDone(selected.id,t.id),unavailable=t.id==='contact_book_copied'&&!data.contact_exists;return <button key={t.id} className={done?'contactDone':''} data-display-write="true" aria-busy={busy} disabled={done&&!canUndo||busy||absent(selected.id)||unavailable||!canRoutine||preview&&!simulate} onClick={()=>void save('routine',[t.id])} aria-pressed={done} aria-label={`${t.name}，${done&&canUndo?'按一下取消勾選':'按一下完成'}`}><span className="contactTick" aria-hidden="true">{done?'✓':''}</span><span>{t.name}{(done&&canUndo||absent(selected.id)||unavailable||!canRoutine)&&<small>{absent(selected.id)?'今天請假':unavailable?'尚未建立聯絡簿':!canRoutine?'尚未開放':'再按一次取消'}</small>}</span></button>;})}</div>}
 {data.homework_enabled&&<div className="contactHomework"><button className={`contactAll ${!missing.length&&data.due.length?'contactDone':''}`} data-display-write="true" aria-busy={busy} disabled={busy||!missing.length||absent(selected.id)||!canHomework||!data.school_day||preview&&!simulate} onClick={()=>void save('homework',missing.map(a=>a.id))}>{busy?'登記中…':!data.due.length?'今天沒有應繳作業':!missing.length?'✓ 今天作業已交':'今天作業都交了'}<small>{absent(selected.id)?'今天請假，無須登記':!missing.length&&data.due.length?'已登記繳交':!canHomework?'尚未開放自行繳交':missing.length?`${missing.length} 項尚未登記`:''}</small></button>{!!missing.length&&!absent(selected.id)&&canHomework&&data.school_day&&<button className="contactSecondary" disabled={busy||preview&&!simulate} onClick={()=>{setPartial(true);setPage(0);}}>我只交了一部分</button>}</div>}
 </>}
 </div>
 {data.homework_enabled&&canHomework&&data.school_day&&canUndo&&Object.keys(undoable).length>0&&!absent(selected.id)&&!partial&&<button className="contactSecondary" data-display-write="true" disabled={busy||preview&&!simulate} onClick={()=>void undoHomework(Object.keys(undoable))}>取消這次登記（{Object.keys(undoable).length}）</button>}
 <p className="contactFeedback" role={error?'alert':'status'} style={{color:error?'#fda4af':'#a6e8ca'}}>{error||message||params.error&&'未能登記，請重新整理或請老師協助。'||''}</p>
 </section>}
 </div>;
}
