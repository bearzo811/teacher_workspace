'use client';
import React,{useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {usePathname,useSearchParams} from 'next/navigation';
import type {DisplayNavItem} from '../../lib/display-navigation';
import styles from './navigation.module.css';
export type {DisplayNavItem} from '../../lib/display-navigation';
const previewViews:Record<string,string>={'/display/contact-book':'contact','/display/learning':'learning','/display/lunch':'lunch','/display/students':'students','/display/debts':'debts','/display/calendar':'calendar','/display/shop':'shop','/display/backpack':'backpack'};
export function DisplayNavigation({items}:{items:DisplayNavItem[]}){
 const path=usePathname(),query=useSearchParams(),[open,setOpen]=useState(false),container=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),popup=useRef<HTMLDivElement>(null);
 const preview=path==='/display/preview',requested=preview?query.get('view'):null;
 const personalChild=['/display/shop','/display/backpack'].includes(path),hasPersonal=items.some(item=>item.href==='/display/students');
 const activePath=personalChild&&hasPersonal?'/display/students':path;
 const index=items.findIndex(item=>preview?previewViews[item.href]===(hasPersonal&&['shop','backpack'].includes(requested??'')?'students':requested):item.href===activePath),current=index>=0?index:0;
 function href(item:DisplayNavItem){if(!preview)return item.href;const next=new URLSearchParams();next.set('view',previewViews[item.href]??'contact');for(const key of ['count','font'])if(query.get(key))next.set(key,query.get(key)!);next.set('mode','interactive');return `/display/preview?${next}`;}
 useEffect(()=>setOpen(false),[path,requested]);
 useEffect(()=>{if(!open)return;const dismiss=(event:PointerEvent)=>{if(!container.current?.contains(event.target as Node))setOpen(false);};document.addEventListener('pointerdown',dismiss);popup.current?.querySelector<HTMLElement>('[aria-current="page"]')?.focus();return()=>document.removeEventListener('pointerdown',dismiss);},[open]);
 if(path==='/display/pair'||!items.length)return null;
 const previous=(current-1+items.length)%items.length,next=(current+1)%items.length;
 return <nav className={styles.bar} aria-label="電子白板分頁">
 <div ref={container} className={styles.switcher} onKeyDown={e=>{if(e.key==='Escape'&&open){e.preventDefault();setOpen(false);trigger.current?.focus();}}}>
 {items.length>1?<Link className={styles.arrow} href={href(items[previous])} aria-label={`上一個功能：${items[previous].label}`}>‹</Link>:<button className={styles.arrow} disabled aria-label="只有一個功能">‹</button>}
 <button ref={trigger} type="button" className={styles.current} aria-expanded={open} aria-controls="display-page-choices" onClick={()=>setOpen(v=>!v)}><span className={styles.label}>{items[current].label}</span><span aria-hidden="true">▾</span></button>
 {items.length>1?<Link className={styles.arrow} href={href(items[next])} aria-label={`下一個功能：${items[next].label}`}>›</Link>:<button className={styles.arrow} disabled aria-label="只有一個功能">›</button>}
 {open&&<div ref={popup} id="display-page-choices" className={styles.choices} role="group" aria-label="選擇電子白板功能">{items.map((item,i)=><Link key={item.href} href={href(item)} aria-current={i===current?'page':undefined} onClick={()=>{setOpen(false);trigger.current?.focus();}}>{item.label}</Link>)}</div>}
 </div>
 {(path==='/display/custom-tasks'||path==='/display/contact-book'||path==='/display/learning'||path==='/display/students'||path==='/display/debts'||preview)&&<div id="display-seat-dock" className={styles.seats}/>}
 </nav>;
}
