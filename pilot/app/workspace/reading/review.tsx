'use client';
import React,{useState,useRef} from 'react';
import {readingKinds,readingStatuses,readingMonthOverdue} from '../../../lib/reading';
import {saveReadingInline,type ReadingResult} from './review-action';
import styles from './review.module.css';
export type ReadingRecord={student_id:string;kind:string;month:string;status:string};
type ReadingProps={classId:string;termId:string;students:{id:string;seat:number;name:string}[];months:string[];checks:ReadingRecord[];today:string;preview?:boolean;simulateFailure?:boolean};
export function ReadingReview({kind='reflection',...props}:ReadingProps&{kind?:'newspaper'|'reflection'}){return <ReadingSections {...props} kinds={[kind]}/>;}

function ReadingCell({classId,termId,student,month,kind,initial,preview,simulateFailure}:{classId:string;termId:string;student:{id:string;seat:number;name:string};month:string;kind:string;initial:string;preview:boolean;simulateFailure:boolean}){
 const [status,setStatus]=useState(initial),[open,setOpen]=useState(false),[pending,setPending]=useState(false),[result,setResult]=useState<ReadingResult|null>(null);
 const button=useRef<HTMLButtonElement>(null),locked=useRef(false);
 const label=`${student.seat} 號 ${student.name}，${month.slice(0,7)} ${readingKinds.find(item=>item.id===kind)?.name}`;
 async function save(next:string){if(locked.current)return;if(next===status){setOpen(false);button.current?.focus();return;}locked.current=true;setPending(true);setResult(null);
  try{const form=new FormData();Object.entries({classId,termId,studentId:student.id,month,kind,status:next}).forEach(([key,value])=>form.set(key,value));const response=preview?await new Promise<ReadingResult>(resolve=>setTimeout(()=>resolve(simulateFailure?{ok:false,message:'示範儲存失敗，原狀態保留。'}:{ok:true,message:'已儲存（示範）。'}),350)):await saveReadingInline(form);setResult(response);if(response.ok){setStatus(next);setOpen(false);}}catch{setResult({ok:false,message:'未收到結果，請先核對最新紀錄再重試。'});}finally{locked.current=false;setPending(false);requestAnimationFrame(()=>button.current?.focus());}
 }
 return <div className={styles.cell} onKeyDown={event=>{if(event.key==='Escape'&&!pending){setOpen(false);button.current?.focus();}}}><button ref={button} type="button" className={styles.status} data-state={status} aria-label={`${label}：${readingStatuses.find(item=>item.id===status)?.name}，點選修改`} aria-expanded={open} aria-busy={pending} disabled={pending} onClick={()=>setOpen(value=>!value)}>{pending?'儲存中…':readingStatuses.find(item=>item.id===status)?.name??'未完成'}</button>{open&&<div className={styles.choices} role="group" aria-label={`${label}選擇狀態`}>{readingStatuses.map(item=><button type="button" key={item.id} aria-pressed={status===item.id} disabled={pending} onClick={()=>save(item.id)}>{item.name}</button>)}<button type="button" disabled={pending} onClick={()=>{setOpen(false);button.current?.focus();}}>取消</button></div>}{result&&<p className={result.ok?styles.screenReader:styles.message} role={result.ok?'status':'alert'}>{result.message}</p>}</div>;
}

export function ReadingSections({kinds,classId,termId,students,months,checks,today,preview=false,simulateFailure=false}:ReadingProps&{kinds:('newspaper'|'reflection')[]}){
 const selected=readingKinds.filter(item=>kinds.includes(item.id));
 if(!selected.length)return <p>尚未開啟閱讀項目，可在「調整閱讀項目」選擇需要的功能。</p>;
 if(!students.length)return <p>班級尚無使用中學生。</p>;
 if(!months.length)return <p>此學期沒有需要追蹤的月份。</p>;
 return <div className={styles.scroll} role="region" aria-label="閱讀與讀報檢核矩陣，可橫向捲動，學生欄固定" tabIndex={0}><table className={styles.table}><caption className={styles.screenReader}>共用學生欄，依項目與月份檢核。點選目前狀態後選擇新狀態，即可儲存。</caption><colgroup span={1}/>{selected.map(kind=><colgroup key={kind.id} span={months.length}/>)}<thead><tr><th rowSpan={2} scope="col" className={styles.studentHeader}>學生</th>{selected.map(kind=><th key={kind.id} colSpan={months.length} scope="colgroup" className={styles.groupHeading}>{kind.name}</th>)}</tr><tr>{selected.flatMap(kind=>months.map((month,index)=><th scope="col" key={`${kind.id}:${month}`} className={index===0?styles.groupStart:undefined}>{month.slice(0,7)}<small>{readingMonthOverdue(month,today)?'已到期':'尚未到期'}</small></th>))}</tr></thead><tbody>{students.map(student=><tr key={student.id}><th scope="row" className={styles.studentCell}><span className={styles.seat}>{student.seat}</span>{student.name}</th>{selected.flatMap(kind=>months.map((month,index)=><td key={`${kind.id}:${month}`} className={index===0?styles.groupStart:undefined}><ReadingCell classId={classId} termId={termId} student={student} month={month} kind={kind.id} initial={checks.find(check=>check.student_id===student.id&&check.kind===kind.id&&check.month===month)?.status??'not_started'} preview={preview} simulateFailure={simulateFailure}/></td>))}</tr>)}</tbody></table></div>;
}
