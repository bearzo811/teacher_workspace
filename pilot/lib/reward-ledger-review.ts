import {rewardAdjustment,rewardDisplay,rewardLevel} from './rewards';
export type LedgerStudent={id:string;seat:number;name:string;coins:number;xp:number};
export type LedgerEntry={id:string;coin_delta:number;xp_delta:number;reason:string;created_at:string};
export function adjustmentPreview(student:LedgerStudent,coinsText:string,xpText:string){const coins=rewardAdjustment(coinsText),xp=rewardAdjustment(xpText);if(coins===null||xp===null||!coins&&!xp)return {ok:false as const,message:'請填寫至少一項增減，範圍為 ±10000。'};if(student.xp+xp<0)return {ok:false as const,message:'XP 不可扣成負數。'};if(!rewardDisplay(student.coins+coins,student.xp+xp))return {ok:false as const,message:'餘額超出範圍。'};return {ok:true as const,coins:Math.max(0,student.coins+coins),xp:student.xp+xp};}
export function ledgerLevel(student:LedgerStudent,base:number){return rewardLevel(student.xp,base);}
