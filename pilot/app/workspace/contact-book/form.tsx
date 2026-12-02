'use client';
import {useActionState,useEffect,useId,useRef,type ReactNode} from 'react';
import {useRouter} from 'next/navigation';
import {submitContact} from './inline-action';
export function ContactForm({children,operation,resetAfterSave=false}:{children:ReactNode;operation:'notes'|'assignment'|'archive'|'restore';resetAfterSave?:boolean}){
 const [state,action,pending]=useActionState(async(previous:Awaited<ReturnType<typeof submitContact>>,data:FormData)=>{
  try{return await submitContact(previous,data);}catch{return {ok:false,message:'未收到儲存結果，輸入內容仍保留。請先另開分頁核對最後紀錄，避免重複新增。'};}
 },{ok:false,message:''}),router=useRouter(),form=useRef<HTMLFormElement>(null),allowReset=useRef(false),id=useId();
 // React actions reset uncontrolled fields on resolution, including returned errors.
 // Permit that reset only after a confirmed successful addition, never on a failed save.
 useEffect(()=>{if(state.ok){if(resetAfterSave){allowReset.current=true;form.current?.reset();allowReset.current=false;}router.refresh();}},[state,resetAfterSave,router]);
 return <form ref={form} action={action} onReset={event=>{if(!allowReset.current)event.preventDefault();}} aria-busy={pending} aria-describedby={state.message&&!pending?id:undefined}><input type="hidden" name="operation" value={operation}/><fieldset disabled={pending} style={{border:0,padding:0,margin:0,minWidth:0}}>{children}</fieldset>{pending&&<p role="status">正在儲存，請稍候…</p>}{state.message&&!pending&&<p id={id} role={state.ok?'status':'alert'} style={{color:state.ok?'var(--success,#12633c)':'var(--error,#a61b2b)'}}>{state.message}</p>}</form>;
}
