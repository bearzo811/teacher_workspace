export type TaskKind='homework'|'cover'|'reward';
export type Phase='ready'|'saving'|'done'|'error';
export type Scenario='normal'|'empty'|'failure'|'long';
export type Decision='completed'|'correction';
export type PreviewTask={id:string;kind:TaskKind;seat:number;student:string;title:string;context:string;received:string;phase:Phase;decision:Decision};
export const groups:{kind:TaskKind;title:string;action:string}[]=[
 {kind:'homework',title:'作業待確認',action:'儲存檢查結果'},
 {kind:'cover',title:'代班待確認',action:'確認代班完成'},
 {kind:'reward',title:'獎品待核銷',action:'確認已使用'},
];
export function fixture(scenario:Scenario):PreviewTask[]{
 if(scenario==='empty')return [];
 const base:Omit<PreviewTask,'phase'|'decision'>[]=[
  {id:'hw-1',kind:'homework',seat:2,student:'示範學生小安',title:'數學習作 p.28–29',context:'12/01 聯絡簿 · 12/02 應繳',received:'今天 08:12'},
  {id:'hw-2',kind:'homework',seat:5,student:'示範學生小禾',title:'國語習作 第五課',context:'12/01 聯絡簿 · 12/02 應繳',received:'今天 08:16'},
  {id:'hw-3',kind:'homework',seat:8,student:'示範學生小晴',title:'數學習作 p.28–29',context:'12/01 聯絡簿 · 12/02 應繳',received:'今天 08:21'},
  {id:'cover-1',kind:'cover',seat:3,student:'示範學生小宇',title:'代班：餐桶（二）、掃前',context:'代替請假的示範學生小樂 · 完成後 +3 金幣',received:'今天 08:35'},
  {id:'reward-1',kind:'reward',seat:6,student:'示範學生小沐',title:'點歌一次',context:'申請使用 1 份 · 核銷不會再次扣幣',received:'昨天 12:10'},
 ];
 const rows=scenario==='long'?Array.from({length:30},(_,i)=>({...base[i%base.length],id:`long-${i}`,seat:i%15+1,student:`示範學生${i%15+1}（測試長姓名及完整資訊換行）`,title:base[i%base.length].title+'，包含訂正與學習紀錄的長文字顯示檢查'})):base;
 return rows.map(row=>({...row,phase:'ready',decision:'completed'}));
}
export function counts(tasks:PreviewTask[]){return {all:tasks.filter(t=>t.phase!=='done').length,...Object.fromEntries(groups.map(g=>[g.kind,tasks.filter(t=>t.kind===g.kind&&t.phase!=='done').length]))} as Record<TaskKind|'all',number>;}
/** In-memory preview reducer only: failed requests never remove a task or silently change its selection. */
export function transition(tasks:PreviewTask[],id:string,event:'start'|'success'|'failure'|Decision):PreviewTask[]{
 return tasks.map(task=>{
  if(task.id!==id)return task;
  if(event==='completed'||event==='correction')return task.phase==='saving'||task.phase==='done'?task:{...task,decision:event};
  if(event==='start')return task.phase==='ready'||task.phase==='error'?{...task,phase:'saving'}:task;
  if(task.phase!=='saving')return task;
  return {...task,phase:event==='success'?'done':'error'};
 });
}
