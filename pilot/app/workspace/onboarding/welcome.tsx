'use client';
import {FirstUseProgress} from '../../components/first-use-progress';
import {useGuideFocus} from './navigation';
import React,{useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {welcomeActions,welcomeStorageKey} from '../../../lib/onboarding';
import styles from './welcome.module.css';
export function WelcomeGuide({classId,initialOpen=false,preview=false,contactEnabled=true,progressive=true,displayReady=true,revision=0}:{classId:string;initialOpen?:boolean;preview?:boolean;contactEnabled?:boolean;progressive?:boolean;displayReady?:boolean;revision?:number}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [open,setOpen]=useState(initialOpen||revision>0),[ready,setReady]=useState(false),[storageError,setStorageError]=useState(false),heading=useRef<HTMLHeadingElement>(null),toggle=useRef<HTMLButtonElement>(null),actions=welcomeActions({preview,contactEnabled,progressive,displayReady});
 useGuideFocus(open);
 useEffect(()=>{if(!initialOpen&&revision===0){setReady(true);return;}try{
  const url=new URL(window.location.href);
  if(initialOpen&&url.searchParams.get('restart')==='1'){
   localStorage.removeItem(welcomeStorageKey(classId,preview,revision));
   url.searchParams.delete('restart');
   history.replaceState(null,'',url);
  }
  setOpen(localStorage.getItem(welcomeStorageKey(classId,preview,revision))!=='dismissed');}catch{setStorageError(true);}setReady(true);},[classId,initialOpen,preview,revision]);
 useEffect(()=>{
  const node=dialog.current;
  if(!ready||!open||!node)return;
  node.showModal();
  heading.current?.focus();
  return ()=>node.close();
 },[ready,open]);
 function close(){setOpen(false);try{localStorage.setItem(welcomeStorageKey(classId,preview,revision),'dismissed');}catch{setStorageError(true);}requestAnimationFrame(()=>toggle.current?.focus());}
 if(!open)return <div className={styles.reopen}><button ref={toggle} type="button" onClick={()=>{setOpen(true);requestAnimationFrame(()=>heading.current?.focus());}}>操作提示</button>{storageError&&<span role="status">無法記住收合設定，下次可能再次顯示。</span>}</div>;
 return <dialog ref={dialog} className={styles.panel} aria-labelledby="welcome-heading" onCancel={close}>
  {initialOpen&&<FirstUseProgress current={4} preview={preview}/>}
  <h2 id="welcome-heading" ref={heading} tabIndex={-1}>從第一份聯絡簿開始</h2>
  <p>{contactEnabled?'寫下今天的作業，讓學生在電子白板上查看。':'先開啟聯絡簿，再加入今天的作業。'}</p>
  <div className={styles.actions}>
   <Link className={styles.primary} href={contactEnabled?actions.contact+'?tour=1':actions.contact} onClick={close}>{contactEnabled?'開始寫聯絡簿':'設定聯絡簿'}</Link>
   <button type="button" onClick={close}>稍後再說</button>
  </div>
 </dialog>;
}
