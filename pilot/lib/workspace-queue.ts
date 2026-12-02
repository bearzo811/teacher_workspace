import {taipeiTimestamp} from './time';
export type QueueKind='homework'|'cover'|'reward';
export type QueueTask={id:string;kind:QueueKind;entity:string;student:string;assignment?:string;stamp?:string;version?:number;request:string;revision:string;seat:number;studentName:string;title:string;context:string;received:string;canReview:boolean;blockedReason?:string};
export type QueueGroup={kind:QueueKind;total:number;page:number;tasks:QueueTask[];enabled:boolean;error:boolean};
export const queueGroups=[{kind:'homework',title:'作業待確認',action:'儲存檢查結果'},{kind:'cover',title:'代班待確認',action:'確認代班完成'},{kind:'reward',title:'獎品待核銷',action:'確認已使用'}] as const;
export function queuePage(value:unknown){return typeof value==='string'&&/^[1-9]\d{0,5}$/.test(value)&&Number(value)<=100000?Number(value):1;}
export function queueHref(params:Record<string,string|undefined>,kind:QueueKind,page:number){
 const q=new URLSearchParams();for(const key of ['day','homeworkPage','coverPage','rewardPage','filter'])if(params[key])q.set(key,params[key]!);
 q.set(kind+'Page',String(page));return '/workspace/today?'+q;
}
export type QueueRaw={homework:{total:number;rows:HomeworkRow[]};cover:{total:number;rows:CoverRow[]};reward:{total:number;rows:RewardRow[]}};
type Base={student_id:string;seat:number;student_name:string};
type HomeworkRow=Base&{assignment_id:string;updated_at:string;content:string;contact_day:string;due_day:string;subject:string;workbook_name:string};
type CoverRow=Base&{id:string;version:number;created_at:string;day:string;coins:number;deleted_at:string|null;absent_name:string;jobs:string|null};
type RewardRow=Base&{id:string;version:number;requested_at:string;item_name:string;item_icon:string;source:string;deleted_at:string|null};
export function normalizeQueue(raw:QueueRaw|null,pages:Record<QueueKind,number>,enabled:Record<QueueKind,boolean>,rewardsEnabled:boolean,purchaseEnabled:boolean,request:()=>string):QueueGroup[]{
 return queueGroups.map(({kind})=>{
  const data=raw?.[kind],error=enabled[kind]&&(!data||!Number.isSafeInteger(data.total)||data.total<0||!Array.isArray(data.rows));
  const base={kind,total:error?0:data?.total??0,page:pages[kind],enabled:enabled[kind],error};
  if(error||!enabled[kind]||!data)return {...base,tasks:[]};
  const tasks:QueueTask[]=kind==='homework'?raw!.homework.rows.map(r=>({id:`homework:${r.assignment_id}:${r.student_id}`,kind,entity:r.assignment_id,assignment:r.assignment_id,student:r.student_id,stamp:r.updated_at,request:request(),revision:r.updated_at,seat:r.seat,studentName:r.student_name,title:`${r.subject}／${r.workbook_name} ${r.content}`,context:`聯絡簿 ${r.contact_day} · 應繳 ${r.due_day}`,received:taipeiTimestamp(r.updated_at),canReview:true})):kind==='cover'?raw!.cover.rows.map(r=>({id:`cover:${r.id}`,kind,entity:r.id,student:r.student_id,version:r.version,request:request(),revision:String(r.version),seat:r.seat,studentName:r.student_name,title:r.jobs??'值日工作（請查看紀錄）',context:`${r.day} · 代替 ${r.absent_name} · 確認完成後 +${r.coins} 金幣`,received:taipeiTimestamp(r.created_at),canReview:!r.deleted_at&&!!r.jobs&&(r.coins===0||rewardsEnabled),blockedReason:r.deleted_at?'學生已移除，請先在設定復原。':!r.jobs?'工作資料缺失，請先查看代班紀錄。':'請先開啟金幣與商店模組，才能發放已約定的代班金幣。'})):raw!.reward.rows.map(r=>({id:`reward:${r.id}`,kind,entity:r.id,student:r.student_id,version:r.version,request:request(),revision:String(r.version),seat:r.seat,studentName:r.student_name,title:`${r.item_icon} ${r.item_name}`,context:'申請使用 1 份 · 核銷不會再次扣幣',received:taipeiTimestamp(r.requested_at),canReview:!r.deleted_at&&(r.source==='gift'||purchaseEnabled),blockedReason:r.deleted_at?'學生已移除，請先在設定復原。':'已購獎品處理尚未啟用，請前往背包確認。'}));
  return {...base,tasks};
 });
}
