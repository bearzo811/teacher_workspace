import {allowedRewardActions,type RewardAction,type RewardState} from './backpack';
export type BackpackFilter='requested'|'available'|'history';
export const backpackFilters={requested:'待核銷',available:'背包物品',history:'歷史紀錄'} as const;
export type BackpackStudent={id:string;seat:number;name:string;deleted_at?:string|null};
export type BackpackReward={id:string;student_id:string;item_name:string;item_icon:string;description:string;source:'gift'|'purchase';price_paid:number;status:RewardState;version:number;created_at:string;requested_at?:string|null};
export type BackpackHistory={id:string;action:string;note:string;created_at:string;version:number};
export function rewardMatches(reward:BackpackReward,filter:BackpackFilter){return filter==='history'?['redeemed','revoked'].includes(reward.status):reward.status===filter;}
export function reviewActions(reward:BackpackReward,student:BackpackStudent|undefined,purchased:boolean):RewardAction[]{return !student||student.deleted_at||(reward.source==='purchase'&&!purchased)?[]:allowedRewardActions(reward.status,reward.source).filter(action=>action!=='request');}
export const shortRewardActions={request:'代登使用',return:'退回',redeem:'核銷',revoke:'撤回'} as const;
