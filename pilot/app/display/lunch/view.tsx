"use client";
import React,{useEffect,useRef,useState} from 'react';
import {displayText} from '../../../lib/display-settings';
import {LunchTaskButton} from './task-button';
import {updateLunchTask,type LunchTaskInput} from './actions';
export type Lunch={day:string;school_day:boolean;duty_enabled:boolean;routines_enabled:boolean;students:{id:string;seat:number;name:string}[];jobs:{id:string;student_id:string|null;job_name:string;group:string;cover_id?:string|null}[];checks:{student_id:string;task_key:string;completed:boolean}[];attendance:{student_id:string;absent:boolean}[]};
const tasks=[{id:'lunch_brushing',name:'刷牙'},{id:'noon_cleaning',name:'打掃'}];
export function LunchView({data,canComplete=false,canToggle=false,preview=false,simulate=false,message}:{data:Lunch;canComplete?:boolean;canToggle?:boolean;preview?:boolean;simulate?:boolean;message?:string}){
 const simulating=preview&&simulate&&process.env.NODE_ENV==='development';
 const [checks,setChecks]=useState(data.checks),[busy,setBusy]=useState<Record<string,boolean>>({}),[feedback,setFeedback]=useState<{error:boolean;text:string}|null>(null);
 const inFlight=useRef(new Set<string>()),attempts=useRef(new Map<string,LunchTaskInput>());
 useEffect(()=>{setChecks(data.checks);attempts.current.clear();},[data]);
 const done=(student:string,task:string)=>checks.some(c=>c.student_id===student&&c.task_key===task&&c.completed),absent=(id:string)=>data.attendance.some(a=>a.student_id===id&&a.absent);
 async function toggle(student:string,task:string){
  const key=`${student}:${task}`;
  if(preview&&!simulating||!canComplete||!data.school_day||absent(student)||inFlight.current.has(key)||done(student,task)&&!canToggle)return;
  inFlight.current.add(key);setBusy(previous=>({...previous,[key]:true}));setFeedback(null);
  const input=attempts.current.get(key)??{student,task,request:crypto.randomUUID(),completed:!done(student,task),expected:done(student,task),day:data.day};
  attempts.current.set(key,input);
  try{
   const result=simulating?await new Promise<{ok:true;completed:boolean}>(resolve=>setTimeout(()=>resolve({ok:true,completed:input.completed}),300)):await updateLunchTask(input);
   if(result.ok){
    setChecks(previous=>[...previous.filter(c=>c.student_id!==student||c.task_key!==task),{student_id:student,task_key:task,completed:result.completed}]);
    const name=data.students.find(s=>s.id===student)?.name??'',label=tasks.find(t=>t.id===task)?.name??'';
    setFeedback({error:false,text:`${name} · ${label}${result.completed?'已完成':'已取消'}`});
   }else setFeedback({error:true,text:result.message});
   if(result.ok||!result.uncertain)attempts.current.delete(key);
  }catch{
   // Preserve the exact request for a lost response: retry must never mint a second award.
   setFeedback({error:true,text:'尚未確認是否成功，請再點同一格重試。'});
  }finally{inFlight.current.delete(key);setBusy(previous=>({...previous,[key]:false}));}
 }
 const present=data.students.filter(s=>!absent(s.id)),batches=Array.from({length:Math.ceil(data.students.length/9)},(_,i)=>data.students.slice(i*9,i*9+9));
 const columns=data.students.length>9?3:Math.max(1,Math.min(3,data.students.length));
 const title=displayText('clamp(22px,1.3vw,44px)'),text=displayText('clamp(16px,1vw,36px)');
 return <main style={{height:'100%',boxSizing:'border-box',padding:'clamp(12px,1vw,24px)',display:'grid',gridTemplateColumns:'minmax(0,1fr) minmax(0,1fr)',gap:'clamp(16px,1vw,32px)',background:'#071020',color:'#eef5ff',fontSize:text}}>
 <section style={{minHeight:0,minWidth:0,display:'flex',flexDirection:'column',gap:12}}><h1 style={{fontSize:title,margin:0}}>今日午餐工作</h1>
 {!data.school_day?<p>今天放假，無值日排程。</p>:!data.duty_enabled?<p>本班未使用值日工作。</p>:!data.jobs.length?<p>今天尚未排定工作，請老師確認值日表。</p>:null}
 <div role="region" aria-label="每位學生午餐工作" tabIndex={0} style={{flex:1,minHeight:0,display:'grid',gridTemplateColumns:`repeat(${columns},minmax(0,1fr))`,overflowY:'auto',overscrollBehavior:'contain',gridAutoRows:data.students.length>9?'minmax(140px,1fr)':'minmax(0,1fr)',gap:10}}>{data.students.map(student=>{
  const upper=done(student.id,'lunch_brushing')?'#245f48':'#111e33',lower=done(student.id,'noon_cleaning')?'#245f48':'#111e33',jobs=data.jobs.filter(job=>job.student_id===student.id);
  return <article key={student.id} style={{minHeight:0,minWidth:0,border:'1px solid #475569',borderRadius:10,padding:'clamp(10px,.8vw,24px)',background:`linear-gradient(to bottom,${upper} 0%,${upper} 50%,${lower} 50%,${lower} 100%)`,overflowY:'auto',overscrollBehavior:'contain'}}><h2 style={{fontSize:displayText('clamp(18px,1.2vw,44px)'),margin:'0 0 12px',overflowWrap:'anywhere'}}>{student.name}{absent(student.id)&&<small style={{color:'#fde68a',fontWeight:400}}> · 請假</small>}</h2><div style={{fontSize:text,lineHeight:1.6,overflowWrap:'anywhere',color:'#e2e8f0'}}>{jobs.length?jobs.map(job=><div key={job.id}>{job.job_name}{job.cover_id&&<small style={{color:'#fde68a'}}>（代班）</small>}</div>):absent(student.id)?'今天休息':'未分配工作'}</div></article>;
 })}</div>{data.jobs.some(job=>!job.student_id)&&<p role="alert" style={{color:'#fde68a',margin:0}}>有工作尚需安排，請老師處理。</p>}</section>
 <section style={{minHeight:0,minWidth:0,display:'flex',flexDirection:'column',gap:12}}><h2 style={{fontSize:title,margin:0}}>午餐任務{simulating&&<small>（虛構操作，不會儲存）</small>}</h2>
 <div style={{flex:1,minHeight:0,overflowY:'auto',overscrollBehavior:'contain'}}>{!data.routines_enabled?<p>本班未使用每日任務。</p>:!data.school_day?<p>今天未開放午餐任務。</p>:tasks.map(task=>{const completed=present.filter(s=>done(s.id,task.id)).length,missing=present.filter(s=>!done(s.id,task.id));return <article key={task.id} style={{padding:'12px 0 20px',borderBottom:'1px solid #334155',marginBottom:12}}><h3 style={{margin:'0 0 10px',display:'flex',justifyContent:'space-between',gap:12,fontSize:text}}><span>{task.name}</span><span style={{color:'#6ee7b7',fontVariantNumeric:'tabular-nums'}}>{completed} / {present.length}</span></h3><div role="progressbar" aria-label={`${task.name}完成進度`} aria-valuenow={completed} aria-valuemin={0} aria-valuemax={Math.max(1,present.length)} style={{height:8,borderRadius:4,background:'#24344b',overflow:'hidden'}}><div style={{width:`${present.length?completed/present.length*100:0}%`,height:'100%',background:'#34d399'}}/></div><p style={{whiteSpace:'normal',margin:'10px 0 0',lineHeight:1.6,overflowWrap:'anywhere',color:missing.length?'#cbd5e1':'#a7f3d0'}}>{missing.length?'未完成：'+missing.map(s=>s.name).join('、'):(present.length?'全部完成':'今天沒有需登記的出席學生')}</p></article>;})}</div>
 {data.routines_enabled&&<section aria-label="下方午餐操作區" style={{flexShrink:0,minHeight:0,maxHeight:'42vh',display:'flex',flexDirection:'column',gap:8,borderTop:'1px solid #475569',paddingTop:12}}>
 <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,flexShrink:0,fontSize:displayText('clamp(14px,.8vw,28px)')}}><span>點自己的格子{canToggle?'，再按可取消':''}</span><div style={{minHeight:'1.5em',color:feedback?.error?'#fda4af':'#a7f3d0'}} role={feedback?.error?'alert':'status'}>{feedback?.text??message??''}</div></div>
 <div role="region" tabIndex={0} aria-label="午餐任務直接點選" style={{minHeight:0,overflowY:'auto',overscrollBehavior:'contain',display:'flex',flexDirection:'column',gap:12}}>{batches.map((students,index)=><div key={index} style={{flexShrink:0,overflowX:'auto',overscrollBehavior:'contain'}}><table style={{width:'100%',tableLayout:'fixed',minWidth:64+students.length*48,borderSpacing:'6px 8px'}}><thead><tr><th style={{width:56}}></th>{students.map(student=><th key={student.id} title={student.name} style={{fontSize:text,fontWeight:600,color:'#cbd5e1'}}>{student.seat}</th>)}</tr></thead><tbody>{tasks.map(task=><tr key={task.id}><th style={{textAlign:'left',fontWeight:600}}>{task.name}</th>{students.map(student=><td key={student.id} style={{textAlign:'center'}}>{absent(student.id)?<span style={{color:'#fde68a',fontSize:displayText('clamp(14px,.8vw,28px)')}}>請假</span>:<LunchTaskButton done={done(student.id,task.id)} label={`${student.name}${task.name}`} pending={!!busy[`${student.id}:${task.id}`]} onClick={()=>void toggle(student.id,task.id)} disabled={preview&&!simulating||!canComplete||!data.school_day||done(student.id,task.id)&&!canToggle}/>}</td>)}</tr>)}</tbody></table></div>)}</div>
 </section>}
 </section></main>;
}
