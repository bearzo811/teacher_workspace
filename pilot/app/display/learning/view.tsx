"use client";
import type {PeriodicSource} from '../../../lib/learning-debts';

import {registeredOptions,type RegisteredTask} from '../../../lib/registered-tasks';
import Link from 'next/link';
import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {DisplayControlDock} from '../seat-dock';
import {displayText} from '../../../lib/display-settings';
import {passportWeeks} from '../../../lib/passports';
import {termWeek,type Term} from '../../../lib/calendar';
import {readingKinds,readingStatuses} from '../../../lib/reading';
const pagerStyle={font:'inherit',color:'#eef5ff',background:'#1e293b',border:'1px solid #64748b',borderRadius:8,minHeight:56,padding:'10px 16px'};
export type Snapshot={periodic_tasks?:PeriodicSource[];task_catalog?:RegisteredTask[];custom_plans?:{id:string;name:string}[];custom_selected?:{id:string;cadence:string;periods:string[];columns?:{period:string;due:string;label:string}[];students:string[];checks:{student_id:string;period:string;completed:boolean}[]};day:string;term:Term|null;passport_enabled:boolean;reading_enabled:boolean;reading_kinds?:string[];students:{id:string;seat:number;name:string}[];plans:{id:string;name:string;first_week:number;last_week:number}[];passport_checks:{passport_id:string;student_id:string;week:number;completed:boolean;missing_parent?:boolean}[];months:string[];reading_checks:{student_id:string;kind:string;month:string;status:string}[]};
export function LearningView({data,student=null,requestedMode,requestedItem,message}:{data:Snapshot;student?:string|null;requestedMode?:string;requestedItem?:string;canComplete?:boolean;message?:string}){
 const [choice,setChoice]=useState(requestedItem),[rowPage,setRowPage]=useState(0),[columnPage,setColumnPage]=useState(0),[capacity,setCapacity]=useState({rows:9,columns:25,paddingY:10});
 const region=useRef<HTMLElement>(null);
 useEffect(()=>setChoice(requestedItem),[requestedItem,requestedMode,student]);
 const selected=data.students.find(s=>s.id===student);
 const legacyItems=[...(data.passport_enabled?data.plans.map(p=>({id:`passport:${p.id}`,name:p.name,plan:p,kind:null,custom:false})):[]),...(data.reading_enabled?registeredOptions(readingKinds.filter(k=>data.reading_kinds==null||data.reading_kinds.includes(k.id)),data.task_catalog,'reading').map(k=>({id:`reading:${k.id}`,name:k.name,plan:null,kind:k.id,custom:false})):[]),...(data.custom_plans??[]).map(t=>({id:`custom:${t.id}`,name:t.name,plan:null,kind:null,custom:true}))];
 const items=data.periodic_tasks?data.periodic_tasks.map(t=>({id:'custom:'+t.id,name:t.name,plan:null,kind:null,custom:true})):legacyItems;
 const active=items.find(item=>item.id===choice)??(requestedMode==='reading'?items.find(item=>item.kind):undefined)??items[0];
 const rows=useMemo(()=>{const all=selected?[selected]:data.students;return active?.custom?all.filter(s=>data.custom_selected?.students.includes(s.id)):all;},[selected,data.students,active?.custom,data.custom_selected]);
 const week=data.term?termWeek(data.day,data.term):null,plan=active?.plan;
 const weeks=plan&&data.term?passportWeeks(plan.first_week,plan.last_week).filter(w=>w<=(termWeek(data.term!.end_date,data.term!)??0)):[];
 const columns=active?.custom?data.custom_selected?.periods??[]:plan?weeks:data.months;
 const rowPages=Math.max(1,Math.ceil(rows.length/capacity.rows)),columnPages=Math.max(1,Math.ceil(columns.length/capacity.columns));
 const currentRowPage=Math.min(rowPage,rowPages-1),currentColumnPage=Math.min(columnPage,columnPages-1);
 const visibleRows=rows.slice(currentRowPage*capacity.rows,(currentRowPage+1)*capacity.rows),visibleColumns=columns.slice(currentColumnPage*capacity.columns,(currentColumnPage+1)*capacity.columns);
 useEffect(()=>{setRowPage(0);setColumnPage(0);},[active?.id,student]);
 useLayoutEffect(()=>{const node=region.current;if(!node)return;function measure(){if(!node)return;const table=node.querySelector('table'),first=table?.querySelector('tbody tr'),head=table?.querySelector('thead'),name=first?.querySelector('th');if(!first||!head||!name)return;
 const font=parseFloat(getComputedStyle(first).fontSize),nameWidth=Math.max(parseFloat(getComputedStyle(name).minWidth)||0,...rows.map(s=>[...`${s.seat} ${s.name}`].reduce((width,char)=>width+(/[\u0000-\u007f]/.test(char)?.65:1)*font,24)));
 const columnWidth=Math.max(52,font*(plan?2.3:3.5)+24),next={rows:9,paddingY:Math.max(0,Math.min(10,Math.floor((node.clientHeight/10-font*1.25-2)/2))),columns:Math.max(1,Math.floor((node.clientWidth-nameWidth-4)/columnWidth))};
 setCapacity(old=>old.rows===next.rows&&old.columns===next.columns&&old.paddingY===next.paddingY?old:next);}
 const observer=new ResizeObserver(measure);observer.observe(node);measure();return()=>observer.disconnect();},[active?.id,rows,plan]);
 const cell={padding:`${capacity.paddingY}px 12px`,borderBottom:'1px solid #334155',textAlign:'center' as const,minWidth:displayText(52),boxSizing:'border-box' as const};
 const nameCell={...cell,textAlign:'left' as const,whiteSpace:'nowrap' as const,position:'sticky' as const,left:0,background:'#111e33',zIndex:1,minWidth:displayText(132)};
 const headerCell={...cell,position:'sticky' as const,top:0,background:'#1b2a40',zIndex:2};
 return <main style={{height:'100%',boxSizing:'border-box',padding:20,background:'#071020',color:'#eef5ff',display:'flex',flexDirection:'column',gap:14,fontSize:displayText('clamp(22px,1.5vw,56px)')}}>
 <header style={{flexShrink:0,display:'flex',justifyContent:'space-between',alignItems:'center',gap:16}}><h1 style={{margin:0,fontSize:displayText('clamp(28px,1.8vw,64px)')}}>{active?.name??'學習進度'}</h1><span style={{color:'#cbd5e1',fontSize:displayText(18)}}>{selected?`${selected.seat} 號 ${selected.name}`:'全班狀態'}{week?` · 第 ${week} 週`:''}</span></header>
 {message&&<p role="status" style={{margin:0,color:'#fbbf24',flexShrink:0}}>{message}</p>}
 <section ref={region} role="region" aria-label={active?`${active.name}全班狀態表`:'學習狀態'} tabIndex={0} style={{flex:1,minHeight:0,minWidth:0,overflow:'auto',overscrollBehavior:'contain'}}>
 {!data.passport_enabled&&!data.reading_enabled&&!data.custom_plans?.length?<p>本班未使用定期檢核。</p>:!data.term?<p>尚無啟用學期。</p>:!active?<p>本學期沒有使用中的檢核項目。</p>:<table style={{borderCollapse:'separate',borderSpacing:0,width:'100%',lineHeight:1.25}} aria-label={active.name}>
 <thead><tr><th scope="col" style={{...nameCell,...headerCell,left:0,zIndex:3,textAlign:'left'}}>座號／姓名</th>{plan?(visibleColumns as number[]).map(w=><th scope="col" key={w} style={headerCell}>W{w}</th>):(visibleColumns as string[]).map(month=><th scope="col" key={month} style={headerCell}>{active.custom?(data.custom_selected?.columns?.find(c=>c.period===month)?.label??(data.custom_selected?.cadence==='monthly'?`${Number(month.slice(5,7))}月`:month.slice(5))): `${Number(month.slice(5,7))}月`}</th>)}</tr></thead>
 <tbody>{visibleRows.map(s=><tr key={s.id}><th scope="row" style={nameCell}>{s.seat} {s.name}</th>{plan?(visibleColumns as number[]).map(w=>{const complete=data.passport_checks.some(c=>c.passport_id===plan.id&&c.student_id===s.id&&c.week===w&&c.completed);return <td key={w} style={{...cell,color:complete?'#6ee7b7':'#cbd5e1'}} aria-label={`第 ${w} 週${complete?'已完成':'未完成'}`}>{complete?<span className="learningComplete" aria-hidden="true">✓</span>:<span aria-hidden="true"> </span>}</td>;}):(visibleColumns as string[]).map(month=>{const custom=data.custom_selected;const status=active.custom?(custom?.checks.some(c=>c.student_id===s.id&&c.period===month&&c.completed)?'completed':'not_started'):data.reading_checks.find(c=>c.student_id===s.id&&c.kind===active.kind&&c.month===month)?.status??'not_started';return <td key={month} style={{...cell,color:status==='completed'?'#6ee7b7':'#cbd5e1'}} aria-label={readingStatuses.find(v=>v.id===status)?.name}>{status==='completed'?<span className="learningComplete" aria-hidden="true">✓</span>:<span aria-hidden="true"> </span>}</td>;})}</tr>)}</tbody>
 </table>}
 </section>
 <DisplayControlDock><div style={{display:'flex',flexWrap:'wrap',alignItems:'center',gap:16,color:'#eef5ff'}}>{items.length>1&&<div role="group" aria-label="切換學習表" style={{display:'flex',flexWrap:'wrap',gap:10,fontSize:displayText('clamp(22px,1.5vw,56px)')}}>{items.map(item=>item.custom?<Link key={item.id} href={'/display/learning?item='+encodeURIComponent(item.id)} aria-current={active?.id===item.id?'page':undefined} style={{display:'inline-flex',alignItems:'center',justifyContent:'center',minHeight:48,padding:'10px 20px',borderRadius:8,border:'1px solid #7dd3fc',background:active?.id===item.id?'#075985':'#1e293b',color:'#f8fafc',fontSize:'inherit',fontWeight:600,textDecoration:'none'}}>{item.name}</Link>:<button type="button" key={item.id} onClick={()=>setChoice(item.id)} aria-pressed={active?.id===item.id} style={{display:'inline-flex',alignItems:'center',justifyContent:'center',flexShrink:0,maxWidth:'100%',overflowWrap:'anywhere',minHeight:48,padding:'10px 20px',borderRadius:8,border:`1px solid ${active?.id===item.id?'#7dd3fc':'#475569'}`,background:active?.id===item.id?'#075985':'#1e293b',color:'#f8fafc',fontSize:'inherit',fontFamily:'inherit',fontWeight:600,cursor:'pointer'}}>{item.name}</button>)}</div>}
 {rowPages>1&&<div role="group" aria-label="切換學生頁" style={{display:'flex',alignItems:'center',gap:12}}><button type="button" style={pagerStyle} disabled={currentRowPage===0} onClick={()=>setRowPage(currentRowPage-1)}>上一頁</button><span aria-live="polite">{currentRowPage*capacity.rows+1}–{Math.min((currentRowPage+1)*capacity.rows,rows.length)}／{rows.length}人</span><button type="button" style={pagerStyle} disabled={currentRowPage===rowPages-1} onClick={()=>setRowPage(currentRowPage+1)}>下一頁</button></div>}
 {columnPages>1&&<div role="group" aria-label="切換週次月份" style={{display:'flex',alignItems:'center',gap:12}}><button type="button" style={pagerStyle} disabled={currentColumnPage===0} onClick={()=>setColumnPage(currentColumnPage-1)}>往前</button><span>{currentColumnPage+1}／{columnPages}</span><button type="button" style={pagerStyle} disabled={currentColumnPage===columnPages-1} onClick={()=>setColumnPage(currentColumnPage+1)}>往後</button></div>}
 </div></DisplayControlDock>
 </main>;
}
