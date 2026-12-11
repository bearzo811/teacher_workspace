import {registeredOptions,type RegisteredTask} from '../../../lib/registered-tasks';
import {DisplaySeatDock} from '../seat-dock';
import {ContactBoard} from './board';
import React from 'react';
import {displayText} from '../../../lib/display-settings';
import Link from 'next/link';
import {type RoutineCheck,type RoutineStudent} from '../../../lib/routines';
import {ContactPersonal} from './personal';
import {SubstitutePanel,type SubstituteSnapshot} from './substitutes';
export type ContactSnapshot={task_catalog?:RegisteredTask[];day:string;week:number|null;class_name:string;school_day:boolean;return_label:string|null;contact_exists:boolean;notes:string;homework_enabled:boolean;contact_enabled?:boolean;routines_enabled:boolean;students:RoutineStudent[];attendance:{student_id:string;absent:boolean}[];routine_checks:(RoutineCheck&{updated_at?:string})[];return_checks:(RoutineCheck&{updated_at?:string})[];undo_submissions?:{assignment_id:string;request:string}[];assigned:{id:string;name:string;content:string;due_day:string}[];due:{id:string;name:string;content:string;contact_day:string;student_ids?:string[]}[];homework_checks:{assignment_id:string;student_id:string;status:string}[]};
export type ContactParams={student?:string;notice?:string;error?:string;assignment?:string;task?:string};
export function ContactView({data,student,params={},coverResponse=null,preview=false,simulate=false,previewBase}:{data:ContactSnapshot;student:string|null;params?:ContactParams;coverResponse?:{error:unknown;data:SubstituteSnapshot|null}|null;preview?:boolean;simulate?:boolean;previewBase?:string}){
 const date=new Date(data.day+'T00:00:00Z'),dayLabel=`${date.getUTCFullYear()}年${date.getUTCMonth()+1}月${date.getUTCDate()}日（${'日一二三四五六'[date.getUTCDay()]}）`;
 const absent=(id:string)=>data.attendance.some(a=>a.student_id===id&&a.absent);
 const panel={border:'1px solid #475569',borderRadius:12,background:'#111e33',minHeight:0,minWidth:0,overflowWrap:'anywhere' as const};
 const scroll={minHeight:0,overflowY:'auto' as const,overscrollBehavior:'contain' as const};
 return <main className="contactPage" style={{height:'100%',boxSizing:'border-box',padding:'clamp(12px,1vw,24px)',display:'flex',flexDirection:'column',gap:12,background:'#071020',color:'#eef5ff',fontSize:'var(--contact-body)'}}>
 <section className="contactColumns">
 <div style={{minHeight:0,display:'flex',flexDirection:'column',gap:12}}>
 <article className="contactBoard" style={{...panel,background:'#173d2b',border:'8px solid #80501f',flex:1,display:'flex',flexDirection:'column'}}>
 <h1 style={{fontSize:'var(--contact-board-title)',margin:'0 0 calc(20 * var(--contact-unit))',paddingBottom:'calc(16 * var(--contact-unit))',borderBottom:'1px dashed #a8b9ab',flexShrink:0,display:'flex',justifyContent:'space-between',flexWrap:'wrap',gap:12}}><span>{dayLabel}</span><span>{data.week?`第 ${data.week} 週`:data.return_label??''}</span></h1>
 <ContactBoard works={data.assigned} notes={data.notes} enabled={data.contact_enabled??data.homework_enabled} exists={data.contact_exists}/></article>
 {(coverResponse?.error||coverResponse?.data)&&<div style={{...scroll,maxHeight:'32%',flexShrink:0}}>{coverResponse.error?<p role="alert">代班資料暫時無法載入。</p>:<SubstitutePanel preview={preview} data={coverResponse.data!} student={student} absent={!!student&&absent(student)}/>}</div>}
 </div>
 <ContactPersonal key={`${data.day}:${student??'all'}`} data={data} student={student} preview={preview} simulate={simulate} coverAutomatic={coverResponse?.data?.automatic} params={params} canUndo={process.env.PILOT_DISPLAY_CONTACT_UNDO_ENABLED==='true'} canRoutine={process.env.PILOT_DISPLAY_ROUTINES_ENABLED==='true'} canHomework={process.env.PILOT_DISPLAY_HOMEWORK_SUBMIT_ENABLED==='true'}/>
 </section>
 {data.students.length>0&&<DisplaySeatDock><footer aria-label="選自己的座號" style={{display:'flex',flexWrap:'wrap',alignItems:'center',gap:8}}>{data.students.map(s=><Link key={s.id} prefetch={false} href={previewBase?`${previewBase}&student=${s.id===student?'none':s.id}`:s.id===student?'/display/contact-book':`/display/contact-book?student=${s.id}`}  aria-label={`${s.seat} 號 ${s.name}${s.id===student?'，再按取消':''}`} style={{background:s.id===student?'#fbbf24':'#1e293b',color:s.id===student?'#111827':'#fff',padding:'12px 8px',width:'2.2em',minWidth:64,boxSizing:'border-box',textAlign:'center',flexShrink:0,borderRadius:10,textDecoration:'none',fontSize:displayText('clamp(24px,1.3vw,48px)')}}>{s.seat}</Link>)}</footer></DisplaySeatDock>}
 </main>;
}
