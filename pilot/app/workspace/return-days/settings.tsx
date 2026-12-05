'use client';
import React,{useActionState,useEffect,useState} from 'react';
import {Submit} from '../submit';
import {saveReturnSettings} from './inline-action';
export type ReturnDate={day:string;label:string;enabled:boolean};
export function ReturnSettings({classId,day,initial,school,disabled,onEditingChange}:{classId:string;day:string;initial?:ReturnDate;school:boolean;disabled:boolean;onEditingChange:(editing:boolean)=>void}){
 const [result,action,pending]=useActionState(async(_: {ok:boolean;message:string},form:FormData)=>saveReturnSettings(form),{ok:false,message:''});
 const [label,setLabel]=useState(initial?.label??'返校日'),[enabled,setEnabled]=useState(initial?.enabled??false),[dirty,setDirty]=useState(false),[showResult,setShowResult]=useState(true);
 useEffect(()=>{if(result.ok){setDirty(false);onEditingChange(false);}},[result,onEditingChange]);
 function changed(){setDirty(true);setShowResult(false);onEditingChange(true);}
 function cancel(){setLabel(initial?.label??'返校日');setEnabled(initial?.enabled??false);setDirty(false);setShowResult(false);onEditingChange(false);}
 return <details><summary>返校日設定</summary>{school?<p>上課日使用一般每日任務。</p>:<form action={action} onSubmit={()=>{setShowResult(true);setDirty(true);onEditingChange(true);}}><fieldset disabled={pending||disabled} style={{border:0,padding:0,display:'grid',gap:8}}><input type="hidden" name="classId" value={classId}/><input type="hidden" name="day" value={day}/><label>名稱 <input name="label" value={label} onChange={event=>{setLabel(event.target.value);changed();}} maxLength={60} required style={{maxWidth:220}}/></label><label><input type="checkbox" name="enabled" value="yes" checked={enabled} onChange={event=>{setEnabled(event.target.checked);changed();}}/>啟用返校日任務</label><span>上午打掃、交暑假作業；不改學期週次。</span><div style={{display:'flex',gap:8}}><Submit>儲存返校日</Submit>{dirty&&<button type="button" onClick={cancel}>取消</button>}</div>{dirty&&<span>儲存或取消後可切換日期。</span>}</fieldset>{showResult&&result.message&&<p role={result.ok?'status':'alert'}>{result.message}</p>}</form>}</details>;
}
