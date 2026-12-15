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
 return <section className={styles.panel} aria-labelledby="welcome-heading">{initialOpen&&<FirstUseProgress current={3}/>}<div className={styles.header}><h2 id="welcome-heading" ref={heading} tabIndex={-1}>先寫聯絡簿，其他慢慢來</h2><button type="button" disabled={!ready} onClick={close} aria-label="收起操作提示">稍後再看</button></div><ol className={styles.steps}><li><strong>寫一則叮嚀</strong><span>{progressive?'不必先設定學期。新增作業時，再帶你加入簿本。':'確認學期與簿本後，就能開始寫作業與叮嚀。'}</span></li><li><strong>需要的功能再開</strong><span>{progressive?'點側邊「未啟用」的功能，缺什麼就設定什麼。':'到班級設定選功能，再補必要設定。'}</span></li><li><strong>準備好再開電子白板</strong><span>{actions.display?'配對教室白板，再讓學生操作。':'電子白板開放後，再到班級設定配對白板。'}</span></li></ol><div className={styles.actions}><Link className={styles.primary} href={actions.contact}>{contactEnabled?'寫聯絡簿':'設定聯絡簿'}</Link><Link href={actions.guide}>使用說明</Link>{actions.display&&<Link href={actions.display}>電子白板設定</Link>}</div></section>;
}
