'use client';
import Link from 'next/link';
import React,{useState} from 'react';
import type {RosterStudent} from '../../lib/roster-review';
import {RosterReview} from '../workspace/students/review';
import {saveSettingsReview} from '../workspace/settings/review-action';
import {FirstUseProgress} from '../components/first-use-progress';
import ui from '../workspace/onboarding/initial.module.css';

export type SavedClass={id:string;name:string;students:RosterStudent[];editable:boolean};
export function ClassReview({room,next}:{room:SavedClass;next:()=>void}){
 const [savedName,setSavedName]=useState(room.name);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[editing,setEditing]=useState(false);
 async function save(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(busy||editing)return;
  const form=new FormData(event.currentTarget);
  if(String(form.get('name')).trim()===savedName){next();return;}
  form.set('mode','rename');form.set('classId',room.id);
  setBusy(true);setError('');
  try{
   const result=await saveSettingsReview(form);
   if(result.ok){setSavedName(String(form.get('name')).trim());next();}else setError(result.message);
  }catch{setError('請重新整理核對班名。');}
  finally{setBusy(false);}
 }
 return <main className={ui.initial}>
  <div className={ui.progress}><FirstUseProgress current={2}/></div>
  <section className={ui.panel}>
   <h1>確認班級與名冊</h1>
   <form id="review-class" onSubmit={save}>
    <label style={{display:"grid",gap:6,marginBottom:16}}>班級名稱<input name="name" required maxLength={80} defaultValue={room.name} readOnly={!room.editable||busy}/></label>
   </form>
   <RosterReview classId={room.id} students={room.students} managementReady={room.editable&&!busy} onEditing={setEditing}/>
   {error&&<p role="alert">{error}</p>}
   <div className={ui.navigation}>
    <Link href="/">← 上一步：登入</Link>
    <button form="review-class" className={ui.primary} disabled={busy||editing}>{busy?'儲存中…':'下一步：確認學期'}</button>
   </div>
  </section>
 </main>;
}
