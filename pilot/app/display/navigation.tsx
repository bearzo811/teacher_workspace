"use client";
import {displayText} from '../../lib/display-settings';

import Link from 'next/link';
import {usePathname} from 'next/navigation';
import type {DisplayNavItem} from '../../lib/display-navigation';
export type {DisplayNavItem} from '../../lib/display-navigation';
export function DisplayNavigation({items}:{items:DisplayNavItem[]}){
 const path=usePathname();if(path==='/display/pair'||!items.length)return null;
 return <nav aria-label="教室大屏分頁" style={{flexShrink:0,display:'flex',gap:10,flexWrap:'nowrap',alignItems:'center',padding:'12px 20px',background:'#030817',borderTop:'1px solid #334155'}}>{items.map(item=>{const selected=path===item.href||(item.href==='/display/students'&&['/display/shop','/display/backpack'].includes(path));return <Link key={item.href} href={item.href} aria-current={selected?'page':undefined} style={{padding:'12px 18px',borderRadius:10,border:'1px solid #475569',background:selected?'#0369a1':'#1e293b',color:'#f8fafc',fontSize:displayText('clamp(20px,1vw,36px)'),fontWeight:600,textDecoration:'none',flexShrink:0}}>{item.label}</Link>;})}{path==='/display/contact-book'||path==='/display/preview'?<div id="display-seat-dock" style={{flex:1,minWidth:0,overflow:'hidden'}}/>:null}</nav>;
}
