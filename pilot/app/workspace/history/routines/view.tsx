import React from 'react';
import {routineTasks} from '../../../../lib/routines';
import {returnTasks} from '../../../../lib/return-days';
export type TaskHistoryRow={day:string;task_key:string;completed:boolean;term_id?:string};
export function RoutineHistoryTable({regular,returns,terms,returnDays}:{regular:TaskHistoryRow[];returns:TaskHistoryRow[];terms:{id:string;name:string}[];returnDays:{day:string;label:string;enabled:boolean}[]}){
 const termNames=new Map(terms.map(t=>[t.id,t.name])),days=new Map(returnDays.map(d=>[d.day,d]));
 const rows=[...regular.map(r=>({...r,source:`一般任務 · ${termNames.get(r.term_id??'')??'學期資料需檢查'}`,task:routineTasks.find(t=>t.id===r.task_key)?.name??'任務資料需檢查'})),...returns.map(r=>({...r,source:`返校日 · ${days.get(r.day)?.label??'日期資料需檢查'}${days.get(r.day)?.enabled===false?'（目前已關閉）':''}`,task:returnTasks.find(t=>t.id===r.task_key)?.name??'任務資料需檢查'}))].sort((a,b)=>b.day.localeCompare(a.day)||a.source.localeCompare(b.source)||a.task_key.localeCompare(b.task_key));
 const cell={padding:10,border:'1px solid #cbd5e1',verticalAlign:'top' as const};
 return !rows.length?<p>這個月份沒有保存的任務紀錄；不推定為未完成，也不推定為已完成。</p>:<div role="region" aria-label="學生歷史任務紀錄" tabIndex={0} style={{overflowX:'auto'}}><table style={{borderCollapse:'collapse',width:'100%'}}><thead><tr>{['日期','來源','任務','保存狀態'].map(text=><th key={text} style={cell}>{text}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={`${r.day}:${r.term_id??'return'}:${r.task_key}:${i}`}><td style={cell}>{r.day}</td><td style={cell}>{r.source}</td><td style={cell}>{r.task}</td><td style={cell}>{r.completed?'已完成':'未完成（已登記）'}</td></tr>)}</tbody></table></div>;
}
