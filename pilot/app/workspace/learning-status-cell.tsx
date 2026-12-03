'use client';
import React,{useState,useRef,useId,useLayoutEffect} from 'react';
import {createPortal} from 'react-dom';
import {statusPopoverPosition} from '../../lib/status-popover';
import {readingStatuses} from '../../lib/reading';
import styles from './reading/review.module.css';
export type StatusSaveResult={ok:boolean;message:string};
export function LearningStatusCell({initial,label,onSave,disabledStatuses=[]}:{initial:string;label:string;disabledStatuses?:string[];onSave:(status:string)=>Promise<StatusSaveResult>}){
 const [status,setStatus]=useState(initial),[open,setOpen]=useState(false),[pending,setPending]=useState(false),[result,setResult]=useState<StatusSaveResult|null>(null);
 const button=useRef<HTMLButtonElement>(null),panel=useRef<HTMLDivElement>(null),locked=useRef(false),panelId=useId();
 const [position,setPosition]=useState<ReturnType<typeof statusPopoverPosition>|null>(null);
 function focusChoice(){const node=panel.current;(node?.querySelector<HTMLButtonElement>('[aria-pressed="true"]:not(:disabled)')??node?.querySelector<HTMLButtonElement>('button:not(:disabled)'))?.focus();}
 function close(restoreFocus=false){setOpen(false);if(restoreFocus)requestAnimationFrame(()=>button.current?.focus());}
 useLayoutEffect(()=>{
  if(!open||!button.current||!panel.current)return;
  const anchor=button.current.getBoundingClientRect(),bounds=panel.current.getBoundingClientRect();
  setPosition(statusPopoverPosition(anchor,{width:176,height:bounds.height},{width:window.innerWidth,height:window.innerHeight}));
  const frame=requestAnimationFrame(()=>focusChoice());
  function outside(event:PointerEvent){if(!panel.current?.contains(event.target as Node)&&!button.current?.contains(event.target as Node))setOpen(false);}
  function escape(event:KeyboardEvent){if(event.key==='Escape'){event.preventDefault();setOpen(false);requestAnimationFrame(()=>button.current?.focus());}}
  function dismiss(event:Event){if(event.type==='scroll'&&panel.current?.contains(event.target as Node))return;setOpen(false);}
  document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',escape,true);
  window.addEventListener('resize',dismiss);window.addEventListener('scroll',dismiss,true);
  return ()=>{cancelAnimationFrame(frame);document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',escape,true);window.removeEventListener('resize',dismiss);window.removeEventListener('scroll',dismiss,true);};
 },[open,result?.message]);
 async function save(next:string){if(locked.current)return;if(next===status){close(true);return;}locked.current=true;setPending(true);setResult(null);
  try{const response=await onSave(next);setResult(response);if(response.ok){setStatus(next);close(Boolean(panel.current));}}catch{setResult({ok:false,message:'未收到結果，請先核對最新紀錄再重試。'});}finally{locked.current=false;setPending(false);if(panel.current)requestAnimationFrame(()=>focusChoice());}
 }
 return <div className={styles.cell}><button ref={button} type="button" className={styles.status} data-state={status} data-failed={result?.ok===false} title={result?.ok===false?result.message:undefined} aria-label={`${label}：${readingStatuses.find(item=>item.id===status)?.name}，點選修改${result?.ok===false?`。${result.message}`:''}`} aria-expanded={open} aria-controls={panelId} aria-busy={pending} disabled={pending} onClick={()=>{setPosition(null);setOpen(value=>!value);}}>{pending?'儲存中…':readingStatuses.find(item=>item.id===status)?.name??'未完成'}</button>{open&&createPortal(<div ref={panel} id={panelId} className={styles.choices} role="group" aria-label={`${label}選擇狀態`} style={{left:position?.left??0,top:position?.top??0,width:position?.width??176,maxHeight:position?.maxHeight??'calc(100dvh - 16px)',visibility:position?'visible':'hidden'}} onBlur={event=>{const next=event.relatedTarget as Node|null;if(next&&!event.currentTarget.contains(next)&&next!==button.current)setOpen(false);}}>{readingStatuses.map(item=><button className={styles.status} data-state={item.id} type="button" key={item.id} aria-pressed={status===item.id} disabled={pending||disabledStatuses.includes(item.id)} onClick={()=>save(item.id)}>{item.name}{status===item.id?' ✓':''}</button>)}<button type="button" disabled={pending} onClick={()=>close(true)}>取消</button>{result?.ok===false&&<p className={styles.message}>{result.message}</p>}</div>,document.body)}{result&&<span className={styles.screenReader} role={result.ok?'status':'alert'}>{result.message}</span>}</div>;

}
