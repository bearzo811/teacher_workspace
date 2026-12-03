'use client';
import React,{useState,useRef,useId,useLayoutEffect} from 'react';
import {createPortal} from 'react-dom';
import {statusPopoverPosition} from '../../../lib/status-popover';
import {readingKinds,readingStatuses,readingMonthOverdue} from '../../../lib/reading';
import {saveReadingInline,type ReadingResult} from './review-action';
import styles from './review.module.css';
export type ReadingRecord={student_id:string;kind:string;month:string;status:string};
type ReadingProps={classId:string;termId:string;students:{id:string;seat:number;name:string}[];months:string[];checks:ReadingRecord[];today:string;preview?:boolean;simulateFailure?:boolean};
export function ReadingReview({kind='reflection',...props}:ReadingProps&{kind?:'newspaper'|'reflection'}){return <ReadingSections {...props} kinds={[kind]}/>;}

function ReadingCell({classId,termId,student,month,kind,initial,preview,simulateFailure}:{classId:string;termId:string;student:{id:string;seat:number;name:string};month:string;kind:string;initial:string;preview:boolean;simulateFailure:boolean}){
 const [status,setStatus]=useState(initial),[open,setOpen]=useState(false),[pending,setPending]=useState(false),[result,setResult]=useState<ReadingResult|null>(null);
 const button=useRef<HTMLButtonElement>(null),panel=useRef<HTMLDivElement>(null),locked=useRef(false),panelId=useId();
 const [position,setPosition]=useState<ReturnType<typeof statusPopoverPosition>|null>(null);
 function close(restoreFocus=false){setOpen(false);if(restoreFocus)requestAnimationFrame(()=>button.current?.focus());}
 useLayoutEffect(()=>{
  if(!open||!button.current||!panel.current)return;
  const anchor=button.current.getBoundingClientRect(),bounds=panel.current.getBoundingClientRect();
  setPosition(statusPopoverPosition(anchor,{width:176,height:bounds.height},{width:window.innerWidth,height:window.innerHeight}));
  const frame=requestAnimationFrame(()=>panel.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus());
  function outside(event:PointerEvent){if(!panel.current?.contains(event.target as Node)&&!button.current?.contains(event.target as Node))setOpen(false);}
  function escape(event:KeyboardEvent){if(event.key==='Escape'){event.preventDefault();setOpen(false);requestAnimationFrame(()=>button.current?.focus());}}
  function dismiss(event:Event){if(event.type==='scroll'&&panel.current?.contains(event.target as Node))return;setOpen(false);}
  document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',escape,true);
  window.addEventListener('resize',dismiss);window.addEventListener('scroll',dismiss,true);
  return ()=>{cancelAnimationFrame(frame);document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',escape,true);window.removeEventListener('resize',dismiss);window.removeEventListener('scroll',dismiss,true);};
 },[open,result?.message]);
 const label=`${student.seat} 號 ${student.name}，${month.slice(0,7)} ${readingKinds.find(item=>item.id===kind)?.name}`;
 async function save(next:string){if(locked.current)return;if(next===status){close(true);return;}locked.current=true;setPending(true);setResult(null);
  try{const form=new FormData();Object.entries({classId,termId,studentId:student.id,month,kind,status:next}).forEach(([key,value])=>form.set(key,value));const response=preview?await new Promise<ReadingResult>(resolve=>setTimeout(()=>resolve(simulateFailure?{ok:false,message:'示範儲存失敗，原狀態保留。'}:{ok:true,message:'已儲存（示範）。'}),350)):await saveReadingInline(form);setResult(response);if(response.ok){setStatus(next);close(Boolean(panel.current));}}catch{setResult({ok:false,message:'未收到結果，請先核對最新紀錄再重試。'});}finally{locked.current=false;setPending(false);if(panel.current)requestAnimationFrame(()=>panel.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus());}
 }
 return <div className={styles.cell}><button ref={button} type="button" className={styles.status} data-state={status} data-failed={result?.ok===false} title={result?.ok===false?result.message:undefined} aria-label={`${label}：${readingStatuses.find(item=>item.id===status)?.name}，點選修改${result?.ok===false?`。${result.message}`:''}`} aria-expanded={open} aria-controls={panelId} aria-busy={pending} disabled={pending} onClick={()=>{setPosition(null);setOpen(value=>!value);}}>{pending?'儲存中…':readingStatuses.find(item=>item.id===status)?.name??'未完成'}</button>{open&&createPortal(<div ref={panel} id={panelId} className={styles.choices} role="group" aria-label={`${label}選擇狀態`} style={{left:position?.left??0,top:position?.top??0,width:position?.width??176,maxHeight:position?.maxHeight??'calc(100dvh - 16px)',visibility:position?'visible':'hidden'}} onBlur={event=>{const next=event.relatedTarget as Node|null;if(next&&!event.currentTarget.contains(next)&&next!==button.current)setOpen(false);}}>{readingStatuses.map(item=><button className={styles.status} data-state={item.id} type="button" key={item.id} aria-pressed={status===item.id} disabled={pending} onClick={()=>save(item.id)}>{item.name}{status===item.id?' ✓':''}</button>)}<button type="button" disabled={pending} onClick={()=>close(true)}>取消</button>{result?.ok===false&&<p className={styles.message}>{result.message}</p>}</div>,document.body)}{result&&<span className={styles.screenReader} role={result.ok?'status':'alert'}>{result.message}</span>}</div>;

}

export function ReadingSections({kinds,classId,termId,students,months,checks,today,preview=false,simulateFailure=false}:ReadingProps&{kinds:('newspaper'|'reflection')[]}){
 const selected=readingKinds.filter(item=>kinds.includes(item.id));
 if(!selected.length)return <p>尚未開啟閱讀項目，可在「調整閱讀項目」選擇需要的功能。</p>;
 if(!students.length)return <p>班級尚無使用中學生。</p>;
 if(!months.length)return <p>此學期沒有需要追蹤的月份。</p>;
 return <div className={styles.scroll} role="region" aria-label="閱讀與讀報檢核矩陣，可橫向捲動，學生欄固定" tabIndex={0}><table className={styles.table}><caption className={styles.screenReader}>共用學生欄，依項目與月份檢核。點選目前狀態後選擇新狀態，即可儲存。</caption><colgroup span={1}/>{selected.map(kind=><colgroup key={kind.id} span={months.length}/>)}<thead><tr><th rowSpan={2} scope="col" className={styles.studentHeader}>學生</th>{selected.map(kind=><th key={kind.id} colSpan={months.length} scope="colgroup" className={styles.groupHeading}>{kind.name}</th>)}</tr><tr>{selected.flatMap(kind=>months.map((month,index)=><th scope="col" key={`${kind.id}:${month}`} className={index===0?styles.groupStart:undefined}>{month.slice(0,7)}<small>{readingMonthOverdue(month,today)?'已到期':'尚未到期'}</small></th>))}</tr></thead><tbody>{students.map(student=><tr key={student.id}><th scope="row" className={styles.studentCell}><span className={styles.seat}>{student.seat}</span>{student.name}</th>{selected.flatMap(kind=>months.map((month,index)=><td key={`${kind.id}:${month}`} className={index===0?styles.groupStart:undefined}><ReadingCell classId={classId} termId={termId} student={student} month={month} kind={kind.id} initial={checks.find(check=>check.student_id===student.id&&check.kind===kind.id&&check.month===month)?.status??'not_started'} preview={preview} simulateFailure={simulateFailure}/></td>))}</tr>)}</tbody></table></div>;
}
