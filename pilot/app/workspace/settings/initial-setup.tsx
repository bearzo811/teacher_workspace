'use client';
import {FirstTerm} from '../../first-term/term';
import {FirstUseProgress} from '../../components/first-use-progress';
import React,{useEffect,useState} from 'react';
import {readDemoClassroom,saveDemoClassroom} from '../../../lib/demo-classroom';
import {useRouter} from 'next/navigation';
import {parseRosterNames} from '../../../lib/roster-paste';
import {createInitialClass} from './initial-action';
import styles from './review.module.css';
import ui from '../onboarding/initial.module.css';
export function InitialSetup({preview=false,simulateFailure=false}:{preview?:boolean;simulateFailure?:boolean}){
 const [term,setTerm]=useState(false);const router=useRouter(),[hydrated,setHydrated]=useState(false),[name,setName]=useState(''),[text,setText]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[uncertain,setUncertain]=useState(false);useEffect(()=>{if(preview&&readDemoClassroom()){if(readDemoClassroom()?.setup?.term)router.replace('/demo/home');else setTerm(true);return;}setHydrated(true);},[preview,router]);const names=parseRosterNames(text);
 async function save(event:React.FormEvent){event.preventDefault();if(busy||uncertain||!names)return;setBusy(true);setError('');try{const result=preview?{ok:!simulateFailure,message:simulateFailure?'示範儲存失敗，輸入保留。':''}:await createInitialClass(name,names);if(!result.ok){setBusy(false);setError(result.message);setUncertain('uncertain' in result&&!!result.uncertain);return;}if(preview){if(!saveDemoClassroom({name:name.trim(),students:names,modules:['base','contact']})){setError('瀏覽器無法保留預覽資料，請允許此分頁的儲存後再試。');return;}setTerm(true);}else{window.location.replace('/first-term');return;}}catch{setBusy(false);setError('未收到結果，請重新整理核對。');setUncertain(true);}finally{if(preview)setBusy(false);}}

 if(term)return <FirstTerm/>;
 return <main className={`${styles.page} ${ui.initial}`}><div className={ui.progress}><FirstUseProgress current={2}/></div><section className={ui.panel} aria-labelledby="initial-class-heading"><h1 id="initial-class-heading">建立你的班級</h1><form onSubmit={save} className={styles.form} aria-busy={busy}><label>班級名稱<input name="name" required maxLength={80} placeholder="例如：四年甲班" value={name} onChange={e=>setName(e.target.value)} disabled={busy}/></label><label>學生名單<textarea name="students" required rows={7} maxLength={5000} value={text} onChange={e=>setText(e.target.value)} disabled={busy} placeholder={'一行一個姓名，也可從 Excel 貼上座號與姓名兩欄\n王小明\n林小華'} style={{width:'100%',maxWidth:420,boxSizing:'border-box',display:'block',padding:10,fontSize:14}}/></label>{text&&!names&&<p role="alert">請輸入 1–35 位學生，一行一個姓名。</p>}{names&&<details><summary>確認名單（{names.length} 位，自動編座號）</summary><ol style={{maxHeight:240,overflowY:'auto'}}>{names.map((student,index)=><li key={index}>{student}</li>)}</ol></details>}<button className={`${styles.primary} ${ui.primary}`} disabled={!hydrated||busy||uncertain||!names||!name.trim()}>{busy?'儲存中…':'下一步：確認學期'}</button>{error&&<p role="alert" className={styles.error}>{error}</p>}{uncertain&&<button type="button" onClick={()=>window.location.reload()}>重新整理核對</button>}</form></section></main>;
}
