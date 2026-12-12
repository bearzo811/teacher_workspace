'use client';
import {useState,useEffect} from 'react';import type {CustomTask,CustomCheck} from '../../../lib/custom-tasks';import type {Term} from '../../../lib/calendar';import {PeriodicEditor} from './periodic-editor';import {PeriodicMatrix} from './periodic-matrix';
export function PeriodicPanel({room,term,task:initial,checks,students,preview=false,managementReady=false,saved=false}:{room:string;term:Term;task:CustomTask;checks:CustomCheck[];students:{id:string;seat:number;name:string}[];preview?:boolean;managementReady?:boolean;saved?:boolean}){
 const [notice,setNotice]=useState(saved);useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(false),2500);return()=>clearTimeout(timer);},[notice]);
 const [task,setTask]=useState(initial),[editing,setEditing]=useState(!initial.version);
 return <>{notice&&<p role="status">已儲存</p>}<PeriodicEditor managementReady={managementReady} room={room} term={term} task={task} students={students} hasHistory={checks.length>0} preview={preview} onPreviewSaved={setTask} onEditingChange={setEditing}/>{task.version>0&&<>{editing&&<p role="status">先儲存設定，再進行檢核。</p>}<PeriodicMatrix key={task.id+':'+task.version} room={room} term={term} task={task} checks={checks} students={students} preview={preview} disabled={editing}/></>}</>;
}
