'use client';
import {useGuideFocus} from './navigation';
import React,{useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {OpenTeacherDisplay} from '../open-display';
import styles from './welcome.module.css';

export function ContactGuide({children,enabled,count,notes,writable,canAdd,today,display=false,preview=false}:{
 children:React.ReactNode;enabled:boolean;count:number;notes:boolean;writable:boolean;canAdd:boolean;today:boolean;display?:boolean;preview?:boolean;
}){
 const [minimum,setMinimum]=useState(0),[closed,setClosed]=useState(false);
 const title=useRef<HTMLHeadingElement>(null);
 const step=Math.max(minimum,canAdd?Math.min(count,2):2);
 const stage=!writable?'date':step<2?'work':step===2&&!notes?'notes':'finish';
 const active=enabled&&!closed;
 useGuideFocus(active&&stage!=='finish');
 useEffect(()=>{
  if(!active)return;
  title.current?.focus({preventScroll:true});
  title.current?.scrollIntoView({block:'nearest'});
 },[active,stage,step]);
 function leave(){
  setClosed(true);
  const url=new URL(location.href);
  url.searchParams.delete('tour');
  history.replaceState(null,'',url);
 }
 const heading=stage==='date'?'選擇上課日':stage==='work'?(step?'再加一份作業':'加入第一份作業'):stage==='notes'?'寫一則叮嚀':'查看聯絡簿';
 return <div className={styles.guide} data-stage={active?stage:undefined}>
  {active&&<section className={styles.prompt} aria-label="聯絡簿引導">
   <div className={styles.header}><h2 tabIndex={-1} ref={title}>{heading}</h2>
    <button type="button" onClick={leave}>結束引導</button>
   </div>
   {stage==='date'?<p>請從上方選擇學期中的上課日。</p>:stage==='finish'?<>
    {today&&display&&!preview?<><p>在這台電腦開啟電子白板，看看學生會看到的內容。</p><OpenTeacherDisplay className={styles.openBoard}/></>:<p>{preview?'預覽只保留在這個分頁。':!today?'電子白板顯示今天的聯絡簿。':'可在下方核對作業和叮嚀。'}</p>}
    {count>0&&<div className={styles.actions}>
     <Link className={styles.done} href={(preview?'/demo':'/workspace')+'/features/setup?feature=homework'}>作業繳交</Link>
     {!preview&&<Link className={styles.done} href="/workspace/workbooks">簿本管理</Link>}
    </div>}
    <Link className={styles.done} href={preview?'/demo/home':'/workspace/today'}>完成，回工作台</Link>
   </>:<>
    <p>{stage==='notes'?'例如「明天記得帶剪刀」。叮嚀不用繳交。':step?'選用已建立的簿本，或選「＋ 新增簿本」。':'填寫科目、簿本和頁數。下次就能直接選這本。'}</p>
    <button type="button" className={styles.skip} onClick={()=>setMinimum(stage==='notes'?3:2)}>{stage==='notes'?'略過叮嚀':step?'只有一份，繼續':'略過作業'}</button>
   </>}
  </section>}
  {children}
 </div>;
}
