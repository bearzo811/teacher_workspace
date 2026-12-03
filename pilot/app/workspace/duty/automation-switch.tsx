'use client';
import React,{useState} from 'react';
import {useRouter} from 'next/navigation';
import {configureDutyAutomation} from './review-operations';
import styles from './management.module.css';
export function AutomationSwitch({classId,enabled}:{classId:string;enabled:boolean}){
 const router=useRouter(),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function save(next:boolean){if(busy)return;setBusy(true);setError('');const form=new FormData();form.set('class',classId);form.set('enabled',String(next));try{const result=await configureDutyAutomation(form);if(result.ok)router.refresh();else setError(result.message);}catch{setError('未收到結果，請重新整理核對。');}finally{setBusy(false);}}
 return <div className={styles.toolbar}>{enabled?<><span>自動代班已啟用</span><details><summary>設定</summary><button type="button" disabled={busy} onClick={()=>void save(false)}>停用自動代班</button></details></>:<button type="button" disabled={busy} className={styles.primary} onClick={()=>void save(true)}>{busy?'儲存中…':'啟用自動代班'}</button>}{error&&<span role="alert" className={styles.error}>{error}</span>}</div>;
}
