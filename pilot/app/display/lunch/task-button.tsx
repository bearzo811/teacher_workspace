"use client";
import React from 'react';
import {useFormStatus} from 'react-dom';
export function LunchTaskButton({done,label,disabled=false}:{done:boolean;label:string;disabled?:boolean}){
 const {pending}=useFormStatus();
 return <button type="submit" role="checkbox" aria-checked={done} aria-busy={pending} aria-label={`${label}，${done?'已完成，按一下取消':'未完成，按一下完成'}`} disabled={disabled||pending} style={{width:'100%',minHeight:52,padding:8,border:`2px solid ${done?'#6ee7b7':'#64748b'}`,borderRadius:8,background:done?'#245f48':'#1e293b',color:done?'#d1fae5':'#eef5ff',fontSize:'inherit',fontWeight:700,cursor:disabled||pending?'default':'pointer',opacity:disabled?.65:1}}>{pending?'…':done?'✓':'□'}</button>;
}
