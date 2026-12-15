'use client';
import {FirstUseProgress} from '../../components/first-use-progress';
import React,{useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {welcomeActions,welcomeStorageKey} from '../../../lib/onboarding';
import styles from './welcome.module.css';
export function WelcomeGuide({classId,initialOpen=false,preview=false,contactEnabled=true,progressive=true,displayReady=true,revision=0}:{classId:string;initialOpen?:boolean;preview?:boolean;contactEnabled?:boolean;progressive?:boolean;displayReady?:boolean;revision?:number}){
 const [open,setOpen]=useState(initialOpen||revision>0),[ready,setReady]=useState(false),[storageError,setStorageError]=useState(false),heading=useRef<HTMLHeadingElement>(null),toggle=useRef<HTMLButtonElement>(null),actions=welcomeActions({preview,contactEnabled,progressive,displayReady});
 useEffect(()=>{if(!initialOpen&&revision===0){setReady(true);return;}try{setOpen(localStorage.getItem(welcomeStorageKey(classId,preview,revision))!=='dismissed');}catch{setStorageError(true);}setReady(true);},[classId,initialOpen,preview,revision]);
 function close(){setOpen(false);try{localStorage.setItem(welcomeStorageKey(classId,preview,revision),'dismissed');}catch{setStorageError(true);}requestAnimationFrame(()=>toggle.current?.focus());}
 if(!open)return <div className={styles.reopen}><button ref={toggle} type="button" onClick={()=>{setOpen(true);requestAnimationFrame(()=>heading.current?.focus());}}>操作提示</button>{storageError&&<span role="status">無法記住收合設定，下次可能再次顯示。</span>}</div>;
 return <section className={styles.panel} aria-labelledby="welcome-heading">{initialOpen&&<FirstUseProgress current={4}/>}<div className={styles.header}><h2 id="welcome-heading" ref={heading} tabIndex={-1}>寫第一份聯絡簿</h2><button type="button" disabled={!ready} onClick={close} aria-label="收起操作提示">稍後再看</button></div>{contactEnabled&&<p>加入今天的作業，新增的簿本下次可直接選用。</p>}<div className={styles.actions}>{initialOpen&&<Link href={preview?'/demo/start?review=1':'/first-term?review=1'}>← 上一步：確認學期</Link>}<Link className={styles.primary} href={actions.contact}>{contactEnabled?'寫聯絡簿':'設定聯絡簿'}</Link></div></section>;
}
