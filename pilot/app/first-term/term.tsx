'use client';
import React,{useEffect,useState} from 'react';
import {ClassReview,type SavedClass} from './class-review';
import {FirstUseProgress} from '../components/first-use-progress';
import {schoolPeriod,termError} from '../../lib/first-term';
import {readDemoClassroom,saveDemoClassroom} from '../../lib/demo-classroom';
import {saveCalendarReview} from '../workspace/calendar/review-action';
import ui from '../workspace/onboarding/initial.module.css';

type SavedTerm={id:string;name:string;start_date:string;end_date:string};
export function FirstTerm({room,existing,onBack,initialReview=false}:{initialReview?:boolean;room?:SavedClass;existing?:SavedTerm;onBack?:()=>void}){
 const classId=room?.id;
 const [review,setReview]=useState(initialReview);
 const [period,setPeriod]=useState<ReturnType<typeof schoolPeriod>>();
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[check,setCheck]=useState(false);
 useEffect(()=>setPeriod(existing?{year:Number(existing.name.split(' ')[0]),semester:existing.name.endsWith('上學期')?'上學期':'下學期'}:schoolPeriod()),[existing]);
 async function save(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(busy||check)return;
  const form=new FormData(event.currentTarget);
  const start=String(form.get('start')),end=String(form.get('end'));
  const issue=termError(start,end);
  if(issue){setError(issue);return;}
  const name=form.get('year')+' 學年度 '+form.get('semester');
  setBusy(true);setError('');
  if(!classId){
   const room=readDemoClassroom();
   if(!room||!saveDemoClassroom({...room,setup:{...room.setup,term:{name,start,end}}})){
    setError('無法儲存預覽，請確認瀏覽器允許分頁儲存。');setBusy(false);return;
   }
   window.location.replace('/demo/home?welcome=1');return;
  }
  form.set('classId',classId);form.set('mode',existing?'update':'create');
  if(existing){
   if(existing.name===name&&existing.start_date===start&&existing.end_date===end){window.location.replace('/workspace/today?welcome=1');return;}
   form.set('termId',existing.id);
  }
  form.set('initial','yes');form.set('name',name);
  try{
   const result=await saveCalendarReview(form);
   if(result.ok){window.location.replace('/workspace/today?welcome=1');return;}
   setError(result.message);setCheck(!!result.uncertain);
  }catch{setError('未收到結果，請重新整理核對。');setCheck(true);}
  setBusy(false);
 }
 return <>
 {room&&<div hidden={!review}><ClassReview room={room} next={()=>{setReview(false);window.scrollTo(0,0);}}/></div>}
 <main hidden={review} className={ui.initial}>
  <div className={ui.progress}><FirstUseProgress current={3} locked={busy||check} onClass={()=>{if(onBack)onBack();else setReview(true);window.scrollTo(0,0);}}/></div>
  <section className={ui.panel}><h1>確認學期</h1>
   {period&&<form onSubmit={save} aria-busy={busy}>
    <fieldset className={ui.term} disabled={busy||check}>
     <label>學年度<input name="year" type="number" min="88" max="189" required defaultValue={period.year}/></label>
     <label>學期<select name="semester" defaultValue={period.semester}><option>上學期</option><option>下學期</option></select></label>
     {['start','end'].map((key,i)=><label key={key}>{i?'結業日':'開學日'}<input type="date" name={key} defaultValue={i?existing?.end_date:existing?.start_date} required min="2000-01-01" max="2100-12-31" onClick={e=>{try{e.currentTarget.showPicker?.();}catch{/* Native picker fallback */}}}/></label>)}
    </fieldset>
    {error&&<p role="alert">{error}</p>}
    <div className={ui.navigation}>
    {check?<button type="button" onClick={()=>window.location.reload()}>重新整理核對</button>:<button className={ui.primary} disabled={busy}>{busy?'儲存中…':'確認並進入工作台'}</button>}
    </div>
   </form>}
  </section>
 </main></>;
}
