'use client';
import {useActionState,useEffect,useId,useRef,useState,type ReactNode} from 'react';
import {submitContact,type ContactResult} from './inline-action';
import {needsDeploymentRefresh} from '../../../lib/action-recovery';
export function ContactForm({children,operation,resetAfterSave=false,className}:{children:ReactNode;operation:'notes'|'assignment'|'archive'|'restore';resetAfterSave?:boolean;className?:string}){
 const [state,action,pending]=useActionState<ContactResult,FormData>(async(previous:Awaited<ReturnType<typeof submitContact>>,data:FormData)=>{
  try{return await submitContact(previous,data);}catch(error){return {ok:false,refreshRequired:needsDeploymentRefresh(error),message:needsDeploymentRefresh(error)?'網站已更新，請先核對是否已儲存，再重新載入。輸入內容仍保留，不會自動重送。':'未收到儲存結果，輸入內容仍保留。請先另開分頁核對最後紀錄，避免重複新增。'};}
 },{ok:false,message:''}),form=useRef<HTMLFormElement>(null),allowReset=useRef(false),id=useId(),[slow,setSlow]=useState(false);
 useEffect(()=>{if(!pending){setSlow(false);return;}const timer=setTimeout(()=>setSlow(true),15000);return()=>clearTimeout(timer);},[pending]);
 // React actions reset uncontrolled fields on resolution, including returned errors.
 // Permit that reset only after a confirmed successful addition, never on a failed save.
 useEffect(()=>{if(state.ok){if(resetAfterSave){allowReset.current=true;form.current?.reset();allowReset.current=false;}}},[state,resetAfterSave]);
 return <form className={className} ref={form} action={action} onSubmitCapture={event=>{if(state.refreshRequired)event.preventDefault();}} onReset={event=>{if(!allowReset.current)event.preventDefault();}} aria-busy={pending} aria-describedby={state.message&&!pending?id:undefined}><input type="hidden" name="operation" value={operation}/><fieldset disabled={pending} style={{border:0,padding:0,margin:0,minWidth:0}}>{children}</fieldset>{pending&&<p role="status">{slow?<>儲存時間較長，請勿重複新增。<a href="" target="_blank" rel="noopener">另開分頁核對</a>，本頁輸入仍保留。</>:"正在儲存，請稍候…"}</p>}{state.message&&!pending&&<p id={id} role={state.ok?'status':'alert'} style={{color:state.ok?'var(--success,#12633c)':'var(--error,#a61b2b)'}}>{state.message}{state.refreshRequired&&<> <a href="" target="_blank" rel="noopener">另開分頁核對</a></>}</p>}</form>;
}
