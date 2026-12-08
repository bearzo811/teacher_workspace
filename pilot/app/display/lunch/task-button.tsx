"use client";
import React from 'react';
export function LunchTaskButton({done,label,disabled=false,pending=false,onClick}:{done:boolean;label:string;disabled?:boolean;pending?:boolean;onClick?:()=>void}){
 return <button type="button" role="checkbox" aria-checked={done} aria-busy={pending} aria-label={`${label}，${pending?'儲存中':done?'已完成，按一下取消':'未完成，按一下完成'}`} onClick={onClick} disabled={disabled||pending} style={{width:'100%',boxSizing:'border-box',height:'clamp(56px,4vw,112px)',minHeight:56,padding:8,border:`2px solid ${done?'#6ee7b7':'#52647c'}`,borderRadius:8,background:done?'#245f48':'#17263b',color:done?'#d1fae5':'#eef5ff',fontSize:'1.4em',lineHeight:1,fontWeight:700,cursor:disabled||pending?'default':'pointer',opacity:disabled?.65:1}}>{pending?'…':done?'✓':''}</button>;
}
