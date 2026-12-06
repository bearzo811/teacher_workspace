'use client';
import React,{useEffect,useState} from 'react';
import {saveBasicContact} from './basic-action';
import styles from './contact-book.module.css';
export function BasicContactEditor({classId,day,content,version,preview=false,onPreviewSave,onDraftChange}:{classId:string;day:string;content:string;version:number;preview?:boolean;onPreviewSave?:(text:string)=>boolean;onDraftChange?:(text:string)=>void}){
 const [hydrated,setHydrated]=useState(false);useEffect(()=>setHydrated(true),[]);
 const [text,setText]=useState(content),[savedVersion,setSavedVersion]=useState(version),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(''),[uncertain,setUncertain]=useState(false);
 async function save(event:React.FormEvent){event.preventDefault();if(busy||uncertain)return;setBusy(true);setMessage('');setError('');try{const result=preview?(onPreviewSave&&!onPreviewSave(text)?{ok:false,message:'瀏覽器無法保留內容，輸入已保留。'}:{ok:true,message:'已儲存（示範）',version:savedVersion+1}):await saveBasicContact(classId,day,text,savedVersion);if(!result.ok){setError(result.message);setUncertain('uncertain' in result&&!!result.uncertain);return;}setSavedVersion(result.version!);setMessage(result.message);}catch{setUncertain(true);setError('未收到結果，請重新整理核對。');}finally{setBusy(false);}}
 return <form onSubmit={save} aria-busy={busy}><label htmlFor="basic-contact-text">聯絡事項</label><textarea id="basic-contact-text" value={text} onChange={event=>{setText(event.target.value);onDraftChange?.(event.target.value);setMessage('');}} maxLength={5000} rows={8} disabled={busy||uncertain||!hydrated} placeholder={'例如：\n1. 數習 12–15 頁\n2. 明天帶水壺'}/><button disabled={busy||uncertain||!hydrated}>{busy?'儲存中…':'儲存聯絡事項'}</button>{message&&<p role="status" className={styles.success}>{message}</p>}{error&&<p role="alert">{error}</p>}{uncertain&&<button type="button" onClick={()=>window.location.reload()}>重新整理核對</button>}</form>;
}
