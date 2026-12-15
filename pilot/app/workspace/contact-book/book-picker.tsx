'use client';
import React,{useState,useRef,useEffect} from 'react';

export function BookPicker({books}:{books:{id:string;subject:string;name:string}[]}){
 const [adding,setAdding]=useState(false);
 const select=useRef<HTMLSelectElement>(null);
 useEffect(()=>{
  const form=select.current?.form;
  function reset(event:Event){queueMicrotask(()=>{if(!event.defaultPrevented)setAdding(false);});}
  form?.addEventListener('reset',reset);
  return ()=>form?.removeEventListener('reset',reset);
 },[books.length]);
 const create=!books.length||adding;
 return <div style={{minWidth:0}}>
  <label style={books.length?undefined:{display:"none"}}>科目／簿本
   <select key={books.length?"list":"first"} ref={select} name="workbookId" required defaultValue={books.length?'':'new'} onChange={e=>setAdding(e.target.value==='new')}>
    <option value="" disabled>請選簿本</option>
    {books.map(b=><option key={b.id} value={b.id}>{b.subject}／{b.name}</option>)}
    <option value="new">＋ 新增簿本</option>
   </select>
  </label>
  {create&&<div style={{display:'grid',gap:8}}>
   <label>科目<input name="subject" required maxLength={40} placeholder="例如：國語"/></label>
   <label>簿本名稱<input name="name" required maxLength={40} placeholder="例如：國語習作"/></label>
  </div>}
 </div>;
}
