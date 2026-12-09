"use client";
import React,{useEffect,useState} from 'react';
import {DisplayControlDock} from '../seat-dock';
import {displayText} from '../../../lib/display-settings';
import {passportWeeks} from '../../../lib/passports';
import {termWeek,type Term} from '../../../lib/calendar';
import {readingKinds,readingStatuses} from '../../../lib/reading';
export type Snapshot={day:string;term:Term|null;passport_enabled:boolean;reading_enabled:boolean;reading_kinds?:string[];students:{id:string;seat:number;name:string}[];plans:{id:string;name:string;first_week:number;last_week:number}[];passport_checks:{passport_id:string;student_id:string;week:number;completed:boolean;missing_parent?:boolean}[];months:string[];reading_checks:{student_id:string;kind:string;month:string;status:string}[]};
export function LearningView({data,student=null,requestedMode,requestedItem,message}:{data:Snapshot;student?:string|null;requestedMode?:string;requestedItem?:string;canComplete?:boolean;message?:string}){
 const [choice,setChoice]=useState(requestedItem);
 useEffect(()=>setChoice(requestedItem),[requestedItem,requestedMode,student]);
 const selected=data.students.find(s=>s.id===student),rows=selected?[selected]:data.students;
 const items=[...(data.passport_enabled?data.plans.map(p=>({id:`passport:${p.id}`,name:p.name,plan:p,kind:null})):[]),...(data.reading_enabled?readingKinds.filter(k=>data.reading_kinds==null||data.reading_kinds.includes(k.id)).map(k=>({id:`reading:${k.id}`,name:k.name,plan:null,kind:k.id})):[])];
 const active=items.find(item=>item.id===choice)??(requestedMode==='reading'?items.find(item=>item.kind):undefined)??items[0];
 const week=data.term?termWeek(data.day,data.term):null,plan=active?.plan;
 const weeks=plan&&data.term?passportWeeks(plan.first_week,plan.last_week).filter(w=>w<=(termWeek(data.term!.end_date,data.term!)??0)):[];
 const cell={padding:'10px 12px',borderBottom:'1px solid #334155',textAlign:'center' as const,minWidth:displayText(52),boxSizing:'border-box' as const};
 const nameCell={...cell,textAlign:'left' as const,whiteSpace:'nowrap' as const,position:'sticky' as const,left:0,background:'#111e33',zIndex:1,minWidth:displayText(132)};
 const headerCell={...cell,position:'sticky' as const,top:0,background:'#1b2a40',zIndex:2};
 return <main style={{height:'100%',boxSizing:'border-box',padding:20,background:'#071020',color:'#eef5ff',display:'flex',flexDirection:'column',gap:14,fontSize:displayText('clamp(22px,1.5vw,56px)')}}>
 <header style={{flexShrink:0,display:'flex',justifyContent:'space-between',alignItems:'center',gap:16}}><h1 style={{margin:0,fontSize:displayText('clamp(28px,1.8vw,64px)')}}>{active?.name??'學習進度'}</h1><span style={{color:'#cbd5e1',fontSize:displayText(18)}}>{selected?`${selected.seat} 號 ${selected.name}`:'全班狀態'}{week?` · 第 ${week} 週`:''}</span></header>
 {message&&<p role="status" style={{margin:0,color:'#fbbf24',flexShrink:0}}>{message}</p>}
 <section role="region" aria-label={active?`${active.name}全班狀態表`:'學習狀態'} tabIndex={0} style={{flex:1,minHeight:0,minWidth:0,overflow:'auto',overscrollBehavior:'contain'}}>
 {!data.passport_enabled&&!data.reading_enabled?<p>本班未使用護照與閱讀。</p>:!data.term?<p>尚無啟用學期。</p>:!active?<p>本學期沒有使用中的檢核項目。</p>:<table style={{borderCollapse:'separate',borderSpacing:0,width:'100%'}} aria-label={active.name}>
 <thead><tr><th scope="col" style={{...nameCell,...headerCell,left:0,zIndex:3,textAlign:'left'}}>座號／姓名</th>{plan?weeks.map(w=><th scope="col" key={w} style={headerCell}>W{w}</th>):data.months.map(month=><th scope="col" key={month} style={headerCell}>{Number(month.slice(5,7))}月</th>)}</tr></thead>
 <tbody>{rows.map(s=><tr key={s.id}><th scope="row" style={nameCell}>{s.seat} {s.name}</th>{plan?weeks.map(w=>{const complete=data.passport_checks.some(c=>c.passport_id===plan.id&&c.student_id===s.id&&c.week===w&&c.completed);return <td key={w} style={{...cell,color:complete?'#6ee7b7':'#cbd5e1'}} aria-label={`第 ${w} 週${complete?'已完成':'未完成'}`}>{complete?<span className="learningComplete" aria-hidden="true">✓</span>:<span aria-hidden="true"> </span>}</td>;}):data.months.map(month=>{const status=data.reading_checks.find(c=>c.student_id===s.id&&c.kind===active.kind&&c.month===month)?.status??'not_started';return <td key={month} style={{...cell,color:status==='completed'?'#6ee7b7':status==='missing_parent'?'#fbbf24':'#cbd5e1'}} aria-label={readingStatuses.find(v=>v.id===status)?.name}>{status==='completed'?<span className="learningComplete" aria-hidden="true">✓</span>:status==='missing_parent'?'缺家長':<span aria-hidden="true"> </span>}</td>;})}</tr>)}</tbody>
 </table>}
 </section>
 {items.length>1&&<DisplayControlDock><div role="group" aria-label="切換學習表" style={{display:'flex',flexWrap:'wrap',gap:10,fontSize:displayText('clamp(22px,1.5vw,56px)')}}>{items.map(item=><button type="button" key={item.id} onClick={()=>setChoice(item.id)} aria-pressed={active?.id===item.id} style={{display:'inline-flex',alignItems:'center',justifyContent:'center',flexShrink:0,maxWidth:'100%',overflowWrap:'anywhere',minHeight:48,padding:'10px 20px',borderRadius:8,border:`1px solid ${active?.id===item.id?'#7dd3fc':'#475569'}`,background:active?.id===item.id?'#075985':'#1e293b',color:'#f8fafc',fontSize:'inherit',fontFamily:'inherit',fontWeight:600,cursor:'pointer'}}>{item.name}</button>)}</div></DisplayControlDock>}
 </main>;
}
