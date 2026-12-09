'use client';
import React,{useState} from 'react';
import {displayText} from '../../../lib/display-settings';
import Link from 'next/link';
import {schoolDay,type Term,type DayOverride} from '../../../lib/calendar';
import {daysUntil} from '../../../lib/events';
import styles from './view.module.css';
export type Event={id:string;title:string;day:string;note:string};
export type Calendar={today:string;month:string;term:Term|null;days:DayOverride[];events:Event[];countdowns:Event[]};
export function CalendarView({data,offset=0}:{data:Calendar;offset?:number}){
 const [countPage,setCountPage]=useState(0),[eventId,setEventId]=useState('');
 const start=new Date(data.month+'T00:00:00Z'),firstWeekday=start.getUTCDay(),last=new Date(start.getTime());last.setUTCMonth(last.getUTCMonth()+1);last.setUTCDate(0);const count=last.getUTCDate(),rows=Math.ceil((firstWeekday+count)/7);
 const selected=data.events.find(e=>e.id===eventId),pages=Math.max(1,Math.ceil(data.countdowns.length/3)),safePage=Math.min(countPage,pages-1);
 return <main className={styles.page} style={{fontSize:displayText('clamp(20px,1.1vw,42px)')}}><header><h1>{data.month.slice(0,7)}</h1></header>
 <section className={styles.body}><section className={styles.month}><div className={styles.weekdays}>{['日','一','二','三','四','五','六'].map(day=><strong key={day}>{day}</strong>)}</div><div className={styles.grid} style={{gridTemplateRows:`repeat(${rows},minmax(0,1fr))`}}>{Array.from({length:rows*7},(_,i)=>{const day=i-firstWeekday+1;if(day<1||day>count)return <div key={i}/>;const date=`${data.month.slice(0,7)}-${String(day).padStart(2,'0')}`,holiday=data.term?!schoolDay(date,data.term,data.days):i%7===0||i%7===6,events=data.events.filter(e=>e.day===date),note=data.days.find(d=>d.day===date)?.note;return <article key={i} className={styles.day} data-today={date===data.today}><strong style={{color:holiday?'#fda4af':'#eef5ff'}}>{day}</strong>{events.slice(0,2).map(e=><p key={e.id}>{e.title}</p>)}{!events.length&&note&&<p>{note}</p>}{events.length>2&&<small>另 {events.length-2} 項</small>}</article>;})}</div></section>
 <aside className={styles.countdowns} aria-label="活動倒數"><h2>活動倒數</h2>{!data.countdowns.length&&<p>目前沒有倒數活動。</p>}{data.countdowns.slice(safePage*3,safePage*3+3).map(e=><article key={e.id}><strong>{e.title}</strong><p>{daysUntil(data.today,e.day)===0?'就是今天':`還有 ${daysUntil(data.today,e.day)} 天`}</p><small>{e.day}</small></article>)}{pages>1&&<nav className={styles.pager} aria-label="倒數分頁"><button disabled={safePage===0} onClick={()=>setCountPage(safePage-1)}>上一頁</button><span>{safePage+1}/{pages}</span><button disabled={safePage===pages-1} onClick={()=>setCountPage(safePage+1)}>下一頁</button></nav>}</aside></section>
 <footer className={styles.footer}><nav aria-label="月份切換">{offset>-12&&<Link href={`/display/calendar?offset=${offset-1}`}>上月</Link>}<Link href="/display/calendar">本月</Link>{offset<12&&<Link href={`/display/calendar?offset=${offset+1}`}>下月</Link>}</nav>{data.events.length>0&&<label>活動詳情 <select value={eventId} onChange={e=>setEventId(e.target.value)}><option value="">選擇活動</option>{data.events.map(e=><option key={e.id} value={e.id}>{e.day.slice(5)} {e.title}</option>)}</select></label>}</footer>
 {selected&&<section className={styles.detail} role="region" aria-label="活動詳情"><strong>{selected.day} {selected.title}</strong><p>{selected.note||'沒有其他備註。'}</p><button onClick={()=>setEventId('')}>關閉詳情</button></section>}
 </main>;
}
