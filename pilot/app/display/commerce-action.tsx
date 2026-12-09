'use client';
import React,{useEffect,useRef,useState,useTransition} from 'react';
import {useRouter} from 'next/navigation';
import {needsDeploymentRefresh} from '../../lib/action-recovery';
import {clearCommerceIntent,awaitCommerceResult,commerceStorageKey,readCommerceIntent,type CommerceIntent,type CommerceResult} from '../../lib/commerce-request';
import styles from './commerce-action.module.css';
type Details={kind:'purchase';student:string;resource:string;offer:number;price:number}|{kind:'use';student:string;resource:string;version:number};
export function CommerceAction({details,disabled=false,preview=false,label,successLabel,className,snapshot,perform}:{details:Details;disabled?:boolean;preview?:boolean;label:string;successLabel:string;className?:string;snapshot:string;perform:(input:CommerceIntent)=>Promise<CommerceResult>}){
 const router=useRouter(),[refreshing,startTransition]=useTransition();
 const [ready,setReady]=useState(false),[pending,setPending]=useState(false),[saved,setSaved]=useState<CommerceIntent|null>(null),[message,setMessage]=useState(''),[error,setError]=useState(false),[completed,setCompleted]=useState(false),[mustRefresh,setMustRefresh]=useState(false);
 const lock=useRef(false),confirmedSnapshot=useRef(snapshot),intent=useRef<CommerceIntent|null>(null);
 const storageKey=commerceStorageKey(details.kind,details.student,details.resource,details.kind==='use'?details.version:undefined);
 useEffect(()=>{try{const previous=readCommerceIntent(sessionStorage.getItem(storageKey),details.kind,details.student,details.resource);intent.current=previous;setSaved(previous);if(previous){setMessage('上次結果未確認，請重試確認。');setError(true);}setReady(true);}catch{setMessage('無法保留交易紀錄，請老師協助後再操作。');setError(true);}},[storageKey,details.kind,details.student,details.resource]);
 useEffect(()=>{if(completed&&snapshot!==confirmedSnapshot.current){setCompleted(false);confirmedSnapshot.current=snapshot;}},[snapshot,completed]);
 async function submit(){
 if(lock.current||!ready||preview||mustRefresh||completed||disabled&&!intent.current)return;
 lock.current=true;setPending(true);setMessage('');setError(false);let sent=false;
 try{
 const input=intent.current??{...details,request:crypto.randomUUID()};
 // Persist before sending. A lost response or reload must reuse both key and original offer/version.
 sessionStorage.setItem(storageKey,JSON.stringify(input));intent.current=input;setSaved(input);
 sent=true;const result=await awaitCommerceResult(perform(input));
 if(result.ok){
  // Failure to remove storage is safe: the next attempt replays the confirmed request.
  clearCommerceIntent(sessionStorage,storageKey,input);intent.current=null;setSaved(null);setCompleted(true);setMessage(successLabel);confirmedSnapshot.current=snapshot;
  startTransition(()=>router.refresh());
 }else{
  setError(true);setMessage(result.message);
  if(result.refresh){clearCommerceIntent(sessionStorage,storageKey,input);intent.current=null;setSaved(null);setMustRefresh(true);}
 }
 }catch(cause){setError(true);if(needsDeploymentRefresh(cause)){setMustRefresh(true);setMessage('頁面已更新，請重新整理後確認這次操作。');}else setMessage(sent?'結果尚未確認，請留在此分頁按同一按鈕重試。':'瀏覽器無法保留交易，尚未送出，請老師協助。');}
 finally{lock.current=false;setPending(false);}
 }
 return <div className={styles.action}>
 <button type="button" className={className??styles.button} data-display-write="true" aria-busy={pending||refreshing} disabled={preview||!ready||pending||refreshing||completed||mustRefresh||disabled&&!saved} onClick={()=>void submit()}>{pending?'處理中…':completed?'已完成':saved?'重試確認上次操作':label}</button>
 {message&&<p className={styles.feedback} role={error?'alert':'status'} style={{color:error?'#fda4af':'#a7f3d0'}}>{message}</p>}
 {mustRefresh&&<button type="button" className={styles.button} disabled={refreshing||pending} onClick={()=>{startTransition(()=>router.refresh());setMustRefresh(false);}}>重新整理</button>}
 </div>;
}
