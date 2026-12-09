import React from 'react';
import {displayText} from '../../../lib/display-settings';
import Link from 'next/link';
import {routineProgress,type RoutineCheck,type RoutineStudent} from '../../../lib/routines';
import {isHandedIn,validHomeworkStatus} from '../../../lib/homework';
import {randomUUID} from 'node:crypto';
import {ContactCheckButton} from './check-button';
import {SubstitutePanel,type SubstituteSnapshot} from './substitutes';
export type ContactSnapshot={day:string;week:number|null;class_name:string;school_day:boolean;return_label:string|null;contact_exists:boolean;notes:string;homework_enabled:boolean;contact_enabled?:boolean;routines_enabled:boolean;students:RoutineStudent[];attendance:{student_id:string;absent:boolean}[];routine_checks:RoutineCheck[];return_checks:RoutineCheck[];assigned:{id:string;name:string;content:string;due_day:string}[];due:{id:string;name:string;content:string;contact_day:string}[];homework_checks:{assignment_id:string;student_id:string;status:string}[]};
export type ContactParams={student?:string;notice?:string;error?:string;assignment?:string;task?:string};
export function ContactView({data,student,params={},coverResponse=null,preview=false}:{data:ContactSnapshot;student:string|null;params?:ContactParams;coverResponse?:{error:unknown;data:SubstituteSnapshot|null}|null;preview?:boolean}){
 const selected=data.students.find(s=>s.id===student),isReturn=!!data.return_label;
 const tasks=isReturn?[{id:'morning_cleaning',name:'上午打掃'},{id:'summer_homework_submitted',name:'交暑假作業'}]:[{id:'morning_cleaning',name:'上午打掃'},{id:'contact_book_copied',name:'抄聯絡簿'}];
 const checks=isReturn?data.return_checks:data.routine_checks;
 const absent=(id:string)=>data.attendance.some(a=>a.student_id===id&&a.absent);
 const handed=(id:string,assignment:string)=>{const state=data.homework_checks.find(c=>c.student_id===id&&c.assignment_id===assignment)?.status??'missing';return validHomeworkStatus(state)&&isHandedIn(state);};
 const present=data.students.filter(s=>!absent(s.id)),missing=present.filter(s=>data.due.some(a=>!handed(s.id,a.id)));
 const panel={border:'1px solid #475569',borderRadius:12,padding:'clamp(12px,1vw,24px)',background:'#111e33',minHeight:0,minWidth:0,overflowWrap:'anywhere' as const};
 const scroll={minHeight:0,overflowY:'auto' as const,overscrollBehavior:'contain' as const};
 return <main style={{height:'100%',boxSizing:'border-box',padding:'clamp(12px,1vw,24px)',display:'flex',flexDirection:'column',gap:12,background:'#071020',color:'#eef5ff',fontSize:displayText('clamp(18px,1vw,36px)')}}>
 <section style={{display:'grid',gridTemplateColumns:'minmax(0,1fr) minmax(0,1fr)',gridTemplateRows:selected?'minmax(0,1fr) minmax(0,1fr)':undefined,gap:16,flex:1,minHeight:0}}>
 <div style={{minHeight:0,display:'flex',flexDirection:'column',gap:12}}>
 <article style={{...panel,background:'#123f30',border:'5px solid #80501f',flex:1,display:'flex',flexDirection:'column'}}>
 <h1 style={{fontSize:displayText('clamp(22px,1.5vw,48px)'),margin:'0 0 12px',flexShrink:0,display:'flex',justifyContent:'space-between',gap:12}}><span>{data.day}</span><span>{data.week?`第 ${data.week} 週`:data.return_label??''}</span></h1>
 <div style={{...scroll,flex:1}}>{!(data.contact_enabled??data.homework_enabled)?<p>本班未使用聯絡簿。</p>:<>{!data.contact_exists&&!data.assigned.length&&<p>尚未填寫</p>}<ol style={{paddingLeft:'1.6em',margin:'8px 0',lineHeight:1.6}}>{data.assigned.map(a=><li key={a.id} style={{marginBottom:8}}>{a.name} {a.content}</li>)}</ol><p style={{whiteSpace:'pre-wrap',lineHeight:1.6}}>{data.notes}</p></>}</div></article>
 {(coverResponse?.error||coverResponse?.data)&&<div style={{...scroll,maxHeight:'32%',flexShrink:0}}>{coverResponse.error?<p role="alert">代班資料暫時無法載入。</p>:<SubstitutePanel preview={preview} data={coverResponse.data!} student={student} absent={!!student&&absent(student)}/>}</div>}
 </div>
 {selected&&<section aria-label="今日全班進度" style={{minHeight:0,overflowY:'auto',display:'flex',flexDirection:'column',gap:12}}><h2 style={{margin:0,fontSize:displayText('clamp(22px,1.4vw,44px)')}}>今日進度</h2>{data.routines_enabled&&(data.school_day||isReturn)&&tasks.map(task=>{const progress=routineProgress(data.students,checks,data.attendance,task.id);return <p key={task.id} style={{margin:0,padding:'8px 0',borderBottom:'1px solid #475569'}}>{task.name}<span style={{float:'right',color:'#6ee7b7'}}>{progress.completed}／{progress.total}</span></p>})}{data.homework_enabled&&<p style={{margin:0,padding:'8px 0'}}>今日作業已交<span style={{float:'right',color:'#6ee7b7'}}>{present.length-missing.length}／{present.length}</span></p>}</section>}
 <section aria-label={selected?'個人完成與繳交':'今日進度'} style={{minHeight:0,display:'flex',flexDirection:'column',gap:12,...(selected?{gridColumn:'1 / -1',gridRow:2,fontSize:displayText('clamp(20px,1.1vw,40px)'),padding:'clamp(10px,1vw,24px)',background:'#16253a',borderTop:'2px solid #6fb4ed'}:{})}}>

 <h2 style={{margin:0,fontSize:displayText('clamp(22px,1.4vw,44px)'),flexShrink:0}}>{selected?`${selected.seat} 號 ${selected.name}`:'今日進度'}{selected&&<Link prefetch={false} href="/display/contact-book" style={{float:'right',fontSize:'0.75em',color:'#bfdbfe',padding:'8px 12px'}}>完成，換下一位</Link>}{selected&&absent(selected.id)&&<small style={{color:'#fde68a',marginLeft:12}}>今天請假</small>}</h2>
 {selected&&params.notice==='submitted'&&data.due.some(a=>a.id===params.assignment&&handed(selected.id,a.id))&&<p role="status" style={{color:'#6ee7b7',margin:0}}>已交，等老師檢查。</p>}
 {selected&&params.notice==='routine'&&checks.some(c=>c.student_id===selected.id&&c.task_key===params.task&&c.completed)&&<p role="status" style={{color:'#6ee7b7',margin:0}}>已登記完成。</p>}
 {selected&&params.notice==='cover'&&<p role="status" style={{color:'#6ee7b7',margin:0}}>{coverResponse?.data?.automatic?'已接下代班，完成後請勾選中午打掃。':'已接下代班，完成後請老師確認。'}</p>}
 {params.error&&<p role="alert" style={{color:'#fda4af',margin:0}}>未能登記，請重新整理或請老師協助。</p>}
 <div style={{display:selected?'grid':'flex',gridTemplateColumns:data.homework_enabled&&data.routines_enabled?'minmax(0,1fr) minmax(0,3fr)':'minmax(0,1fr)',flexDirection:'column',gap:12,flex:1,minHeight:0}}>
 <div style={{display:selected&&!data.routines_enabled?'none':'flex',flexDirection:'column',justifyContent:selected?'flex-end':undefined,gap:10,minHeight:0,flex:1,overflowY:'auto',overscrollBehavior:'contain'}}>

 {data.routines_enabled&&(data.school_day||isReturn)&&tasks.map(task=>{const progress=routineProgress(data.students,checks,data.attendance,task.id),done=checks.some(c=>c.student_id===student&&c.task_key===task.id&&c.completed),unavailable=task.id==='contact_book_copied'&&!data.contact_exists;return <article key={task.id} style={{...panel,flex:selected?'0 0 auto':1,padding:selected?0:panel.padding,border:selected?'none':panel.border,background:selected?'transparent':panel.background,display:'flex',flexDirection:'column',gap:8}}>
 {!selected&&<h3 style={{margin:0,fontSize:'inherit'}}>{task.name}<span style={{float:'right',color:'#6ee7b7'}}>{progress.completed}／{progress.total}</span></h3>}
 {selected?(absent(selected.id)?<span style={{color:'#fde68a'}}>{task.name} · 今天請假</span>:unavailable?<span>尚未建立聯絡簿</span>:done?<span style={{color:'#6ee7b7'}}>✓ {task.name}</span>:process.env.PILOT_DISPLAY_ROUTINES_ENABLED==='true'?<ContactCheckButton key={`${data.day}:${selected.id}:${task.id}`} preview={preview} label={task.name} input={{kind:'routine',student:selected.id,target:task.id,request:randomUUID(),day:data.day}}/>:<span>尚未完成</span>):<div style={{...scroll,flex:1,lineHeight:1.5,color:progress.missing.length?'#fda4af':'#6ee7b7'}}>{progress.missing.length?`未完成：${progress.missing.map(s=>s.name).join('、')}`:progress.total?'全部完成':'今天沒有需登記的出席學生'}</div>}</article>;})}
 {data.routines_enabled&&!data.school_day&&!isReturn&&<p>今天沒有上課日或返校日任務。</p>}
 {!selected&&data.homework_enabled&&<article style={{...panel,flex:1,display:'flex',flexDirection:'column',gap:8}}><h3 style={{margin:0,fontSize:'inherit'}}>作業<span style={{float:'right',color:'#6ee7b7'}}>{present.length-missing.length}／{present.length}</span></h3><div style={{...scroll,flex:1,color:missing.length?'#fda4af':'#6ee7b7',lineHeight:1.5}}>{!data.due.length?'今天沒有應繳作業。':!present.length?'今天沒有需繳交的出席學生。':missing.length?`未交：${missing.map(s=>s.name).join('、')}`:'全班已交'}</div></article>}
 </div>
 {selected&&data.homework_enabled&&<article style={{minWidth:0,minHeight:0,flex:1,display:'flex',flexDirection:'column',gap:10}}><h3 style={{margin:0,fontSize:'inherit',flexShrink:0}}>今日應繳作業</h3><div aria-label="今日應繳作業清單" tabIndex={0} style={{...scroll,flex:1,display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,calc(clamp(220px,18vw,640px) * var(--pilot-display-scale,1))),1fr))',alignContent:'start',gap:10}}>
 {!data.due.length?<p>今天沒有應繳作業。</p>:data.due.map(a=>{const done=handed(selected.id,a.id),label=`${a.name} ${a.content}`;return <div key={a.id} style={{minWidth:0,background:done?'#173e32':'transparent',borderRadius:8,padding:done||absent(selected.id)?12:0}}>{done?<span style={{color:'#a7f3d0'}}>✓ 已交 · {label}</span>:absent(selected.id)?<span>{label} · 今天請假</span>:process.env.PILOT_DISPLAY_HOMEWORK_SUBMIT_ENABLED==='true'&&data.school_day?<ContactCheckButton key={`${data.day}:${selected.id}:${a.id}`} preview={preview} label={label} input={{kind:'homework',student:selected.id,target:a.id,request:randomUUID(),day:data.day}}/>:<span>未交 · {label}</span>}</div>;})}
 </div></article>}
 </div></section></section>
 <footer aria-label="選自己的座號" style={{flexShrink:0,display:'flex',alignItems:'center',gap:8,overflowX:'auto',overscrollBehavior:'contain'}}>{data.students.map(s=><Link key={s.id} prefetch={false} href={s.id===student?'/display/contact-book':`/display/contact-book?student=${s.id}`} aria-label={`${s.seat} 號 ${s.name}${s.id===student?'，再按取消':''}`} style={{background:s.id===student?'#fbbf24':'#1e293b',color:s.id===student?'#111827':'#fff',padding:'12px 18px',minWidth:24,textAlign:'center',flexShrink:0,borderRadius:10,textDecoration:'none',fontSize:displayText(24)}}>{s.seat}</Link>)}</footer>
 </main>;
}
