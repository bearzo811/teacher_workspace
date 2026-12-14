import {validDate} from './calendar';
export type AuditRow={day:string;status:'passed'|'attention'|'failed';checked_at:string;issues:Record<string,number>;sources:{passport?:{entries:number;actual_coins:number};homework?:{entries:number;actual_coins:number}}};
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function parseSettlementAudits(data:unknown):AuditRow[]|null{
 if(!Array.isArray(data)||data.length>14)return null;
 const rows:AuditRow[]=[];
 for(const item of data){
  if(!object(item)||typeof item.day!=='string'||!validDate(item.day)||rows.some(row=>row.day===item.day)||!['passed','attention','failed'].includes(String(item.status))||typeof item.checked_at!=='string'||!Number.isFinite(Date.parse(item.checked_at))||!object(item.report))return null;
  const issues:Record<string,number>={},sources:AuditRow['sources']={};
  if(item.status!=='failed'){
   if(!object(item.report.issues)||!object(item.report.sources))return null;
   for(const [key,n]of Object.entries(item.report.issues)){if(!Number.isSafeInteger(n)||Number(n)<1)return null;issues[key]=Number(n);}
   if((item.status==='passed')!==!Object.keys(issues).length)return null;
   for(const key of ['passport','homework'] as const){const value=item.report.sources[key];if(!object(value)||!Number.isSafeInteger(value.entries)||Number(value.entries)<0||!Number.isSafeInteger(value.actual_coins)||Number(value.actual_coins)>0)return null;sources[key]={entries:Number(value.entries),actual_coins:Number(value.actual_coins)};}
  }
  rows.push({day:item.day,status:item.status as AuditRow['status'],checked_at:item.checked_at,issues,sources});
 }
 return rows.sort((a,b)=>b.day.localeCompare(a.day));
}
const labels:Record<string,string>={balance_mismatch_or_negative:'帳本與餘額不一致，或出現負餘額',homework_ineligible_receipt:'作業有不符合扣點條件的收據',passport_ineligible_receipt:'護照有未到期或已完成的扣點收據',passport_holiday_receipt:'護照在放假日產生扣點收據',passport_duplicate:'護照有重複扣點收據',homework_duplicate:'作業有重複扣點收據'};
export function auditIssueLabel(key:string){if(labels[key])return labels[key];for(const [prefix,name]of [['passport','護照'],['homework','作業']]){if(key===prefix+'_absent_receipt')return name+'在請假日產生扣點收據';if(key===prefix+'_settlement_missing_or_failed')return name+'結算缺少成功紀錄';if(key===prefix+'_receipt_count')return name+'結算筆數與收據不符';if(key===prefix+'_invalid_debit')return name+'扣款或 XP 變動不符規則';}return '其他核帳異常，請聯絡管理者';}
export function auditState(rows:readonly AuditRow[],now:Date,enabledOn:string|null){
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(now),expected=new Date(Date.parse(today)-86400000).toISOString().slice(0,10),row=rows.find(r=>r.day===expected);
 if(enabledOn&&enabledOn>expected)return {state:'waiting',label:'首次核帳尚未到期',expected};
 if(row)return {state:row.status,label:row.status==='passed'?'昨日核帳通過':row.status==='attention'?'昨日核帳發現異常':'昨日核帳未完成',expected,row};
 if(!enabledOn)return {state:'disabled',label:'目前未啟用自動扣點',expected};
 const minute=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now).replace(':',''));
 return {state:minute<20?'waiting':'missing',label:minute<20?'等待凌晨 00:20 核帳':'尚未收到昨日核帳結果',expected};
}
