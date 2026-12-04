'use client';
import React,{useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {saveShopSettingsReview,type ShopSettingsResult} from './settings/review-action';
import styles from './review.module.css';
export type ShopOpening={is_open:boolean;version:number;rulesConfirmed:boolean;unavailable?:boolean};
export function ShopOpeningControl({classId,settings,disabled=false,preview=false,simulateFailure=false,onBusyChange}:{classId:string;settings:ShopOpening;disabled?:boolean;preview?:boolean;simulateFailure?:boolean;onBusyChange?:(busy:boolean)=>void}){
 const router=useRouter(),[open,setOpen]=useState(settings.is_open),[version,setVersion]=useState(settings.version),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[unverified,setUnverified]=useState(false),lock=useRef(false);
 useEffect(()=>{setOpen(settings.is_open);setVersion(settings.version);setUnverified(false);},[settings.is_open,settings.version]);
 async function toggle(){if(lock.current||disabled||settings.unavailable||unverified||!open&&!settings.rulesConfirmed)return;lock.current=true;setBusy(true);onBusyChange?.(true);setError('');setNotice('');const target=!open;
 try{let result:ShopSettingsResult;if(preview){await new Promise(resolve=>setTimeout(resolve,300));result=simulateFailure?{ok:false,message:'示範儲存失敗，原設定保留。'}:{ok:true,message:`商店已${target?'開放':'關閉'}（示範）。`,settings:{is_open:target,version:version+1}};}else{const form=new FormData();Object.entries({classId,mode:target?'open':'close',version:String(version),confirm:'yes'}).forEach(([key,value])=>form.set(key,value));result=await saveShopSettingsReview(form);}
 if(!result.ok){setError(result.message);return;}if(result.settings){setOpen(result.settings.is_open);setVersion(result.settings.version);}else setUnverified(true);setNotice(result.message);if(!preview)router.refresh();
 }catch{setError('未收到結果，請重新整理核對。');}finally{lock.current=false;setBusy(false);onBusyChange?.(false);}}
 return <div className={styles.opening}><button type="button" role={settings.unavailable||unverified?undefined:'switch'} aria-checked={settings.unavailable||unverified?undefined:open} aria-label={settings.unavailable||unverified?'商店狀態待確認':'商店開放'} disabled={disabled||busy||settings.unavailable||unverified||!open&&!settings.rulesConfirmed} onClick={()=>void toggle()}>{settings.unavailable||unverified?'商店狀態待確認':busy?'商店：儲存中…':`商店：${open?'開放':'關閉'}`}</button>{!settings.unavailable&&!open&&!settings.rulesConfirmed&&<span className={styles.secondary}>{preview?'請先確認獎勵規則':<Link href="/workspace/rewards/rules">先設定獎勵規則</Link>}</span>}{(settings.unavailable||unverified)&&<button type="button" onClick={()=>window.location.reload()}>重新整理</button>}<span role="status" className={styles.notice}>{notice}</span>{error&&<span role="alert" className={styles.error}>{error}</span>}</div>;
}
