'use client';
import React,{useActionState} from 'react';
import {Submit} from '../submit';
import {saveReturnSettings} from './inline-action';
export type ReturnDate={day:string;label:string;enabled:boolean};
export function ReturnSettings({classId,day,initial,school,disabled}:{classId:string;day:string;initial?:ReturnDate;school:boolean;disabled:boolean}){
 const [result,action,pending]=useActionState(async(_: {ok:boolean;message:string},form:FormData)=>saveReturnSettings(form),{ok:false,message:''});
 return <details><summary>返校日設定</summary>{school?<p>上課日使用一般每日任務。</p>:<form action={action}><fieldset disabled={pending||disabled} style={{border:0,padding:0,display:'grid',gap:8}}><input type="hidden" name="classId" value={classId}/><input type="hidden" name="day" value={day}/><label>名稱 <input name="label" defaultValue={initial?.label??'返校日'} maxLength={60} required style={{maxWidth:220}}/></label><label><input type="checkbox" name="enabled" value="yes" defaultChecked={initial?.enabled??false}/>啟用返校日任務</label><span>上午打掃、交暑假作業；不改學期週次。</span><Submit>儲存返校日</Submit></fieldset>{result.message&&<p role={result.ok?'status':'alert'}>{result.message}</p>}</form>}</details>;
}
