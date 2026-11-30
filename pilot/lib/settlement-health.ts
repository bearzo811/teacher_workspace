import {validDate} from './calendar';
export type SettlementRun={day:string;status:'success'|'failed';entry_count:number;attempts:number;error_code:string|null};
export type SettlementHealth={state:'disabled'|'module-off'|'not-started'|'invalid'|'success'|'failed'|'missing';label:string;detail:string;expectedDay:string|null};
export function settlementHealth({today,modulesEnabled,enabled,enabledOn,runs}:{today:string;modulesEnabled:boolean;enabled:boolean;enabledOn:string|null;runs:readonly SettlementRun[]}):SettlementHealth{
 const result=(state:SettlementHealth['state'],label:string,detail:string,expectedDay:string|null=null)=>({state,label,detail,expectedDay});
 if(!validDate(today))return result('invalid','日期無法判斷','暫不判定結算狀態。');
 if(!modulesEnabled)return result('module-off','相關模組未開啟','目前不應執行這項結算。');
 if(!enabled)return result('disabled','本班未啟用','不應產生新的扣點。');
 if(!enabledOn||!validDate(enabledOn))return result('invalid','起算設定需檢查','請重新確認本班設定。');
 const expected=new Date(Date.parse(today)-86400000).toISOString().slice(0,10);
 if(expected<enabledOn)return result('not-started','尚未到首次結算','從啟用日結束後才開始檢查紀錄。',expected);
 const matching=runs.filter(run=>run.day===expected);
 if(matching.length>1)return result('invalid','紀錄不一致','請核對結算來源，不以其中一筆判定成功。',expected);
 const run=matching[0];
 if(!run)return result('missing','尚無昨日結算紀錄','可能仍待排程或需要檢查；此狀態本身不代表已扣款或已故障。',expected);
 if(!Number.isSafeInteger(run.entry_count)||run.entry_count<0||!Number.isSafeInteger(run.attempts)||run.attempts<1||(run.status==='failed'&&run.entry_count!==0))return result('invalid','紀錄需檢查','暫不顯示成功或扣點項數。',expected);
 if(run.status==='success')return result('success','已有成功結算紀錄',`${expected} 已處理，扣點 ${run.entry_count} 項；這不區分人工執行或自然排程。`,expected);
 if(run.status==='failed'){const code=run.error_code&&/^[A-Z0-9]{5}$/.test(run.error_code)?run.error_code:'未知類型';return result('failed','昨日結算失敗',`${expected} 嘗試 ${run.attempts} 次，錯誤類型 ${code}；失敗批次應已回滾，請核對收據與帳本。`,expected);}
 return result('invalid','紀錄需檢查','暫不判定成功。',expected);
}
