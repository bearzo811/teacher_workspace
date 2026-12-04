'use client';
import React,{useState,useTransition} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import styles from './page.module.css';
export function HomeworkNavigation({current,day}:{current:'daily'|'workbook';day:string}){
 const router=useRouter(),[pending,startTransition]=useTransition(),[target,setTarget]=useState('');
 const links=[{id:'daily',href:`/workspace/homework?day=${day}`,label:'當日檢核'},{id:'workbook',href:'/workspace/homework/progress',label:'簿本總覽'}];
 return <nav className={styles.views} aria-label="作業檢核檢視">{links.map(link=><Link key={link.id} href={link.href} aria-current={current===link.id?'page':undefined} aria-busy={pending&&target===link.id} onClick={e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;e.preventDefault();if(pending)return;setTarget(link.id);startTransition(()=>router.push(link.href));}}>{pending&&target===link.id?'載入中…':link.label}</Link>)}</nav>;
}
