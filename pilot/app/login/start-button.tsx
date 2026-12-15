'use client';
import React from 'react';
import {useFormStatus} from 'react-dom';
export function GoogleStartButton({className,label='使用 Google 帳號開始'}:{className?:string;label?:string}){
 const {pending}=useFormStatus();
 return <button type="submit" className={className} disabled={pending} aria-busy={pending}>{pending?'正在前往 Google…':label}</button>;
}
