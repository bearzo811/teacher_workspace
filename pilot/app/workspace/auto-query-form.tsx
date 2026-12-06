'use client';
import {useState,useTransition,type ReactNode} from 'react';
import {usePathname,useRouter} from 'next/navigation';
export function AutoQueryForm({children,className}:{children:ReactNode;className?:string}){
 const router=useRouter(),pathname=usePathname(),[pending,start]=useTransition(),[error,setError]=useState('');
 function navigate(form:HTMLFormElement){
  if(!form.checkValidity())return;
  const query=new URLSearchParams();
  const setup=new URLSearchParams(window.location.search).get('setup');if(setup&&['contact','homework','passport','reading','routines','duty','rewards','levels','backpack','shop'].includes(setup))query.set('setup',setup);
  for(const [key,value] of new FormData(form))if(typeof value==='string')query.append(key,value);
  for(const field of form.querySelectorAll<HTMLInputElement>('input[type=date],input[type=month]'))if(field.value&&(field.value<'2000-01'||field.value>'2100-12-31'))return;
  if(query.get('from')&&query.get('day')&&query.get('from')!>query.get('day')!){setError('起日不能晚於截至日期');return;}
  setError('');
  start(()=>router.push(`${pathname}?${query}`));
 }
 return <form className={className} aria-busy={pending} onChange={event=>navigate(event.currentTarget)} onSubmit={event=>{event.preventDefault();navigate(event.currentTarget);}}>{children}{error&&<span role="alert">{error}</span>}{pending&&<span role="status">載入中…</span>}</form>;
}
