import type {RewardRules} from './reward-rules';
import {moduleEnabled,type ModuleId} from './modules';
export const rewardGroups = [
 {id:'routine',title:'生活任務',module:'routines',fields:['routine_coins','routine_xp'],flag:'PILOT_ROUTINE_REWARDS_ENABLED',table:'pilot_routine_reward_settings',rpc:'configure_pilot_routine_rewards',hint:'每項完成；只有今天新完成的任務計獎。'},
 {id:'homework',title:'作業',module:'homework',fields:['homework_on_time_coins','homework_late_coins'],flag:'PILOT_HOMEWORK_REWARDS_ENABLED',table:'pilot_homework_reward_settings',rpc:'configure_pilot_homework_rewards',hint:'確認已完成才計獎；待確認、待訂正不發獎勵。'},
 {id:'passport',title:'護照',module:'passport',fields:['passport_monday_coins','passport_tuesday_coins','passport_wednesday_coins','passport_thursday_coins','passport_friday_coins'],flag:'PILOT_PASSPORT_REWARDS_ENABLED',table:'pilot_passport_reward_settings',rpc:'configure_pilot_passport_rewards',hint:'提早完成採週一額度，只給金幣。'},
 {id:'reading',title:'閱讀／讀報',module:'reading',fields:['reading_newspaper_coins','reading_reflection_coins'],flag:'PILOT_READING_REWARDS_ENABLED',table:'pilot_reading_reward_settings',rpc:'configure_pilot_reading_rewards',hint:'每月完成，只給金幣；兩項共用獎勵開關。'},
 {id:'substitute',title:'自願代班',module:'duty',fields:['substitute_coins'],hint:'中午打掃完成後結算；自動代班開關仍在值日與代班。'},
 {id:'homework-overdue',title:'作業未交',module:'homework',fields:['homework_missed_coins'],flag:'PILOT_HOMEWORK_OVERDUE_ENABLED',table:'pilot_homework_overdue_settings',rpc:'configure_pilot_homework_overdue',hint:'每份未交作業只扣一次；已交待確認、待訂正不扣。'},
 {id:'passport-overdue',title:'護照逾期',module:'passport',fields:['passport_overdue_daily_coins'],flag:'PILOT_PASSPORT_OVERDUE_ENABLED',table:'pilot_passport_overdue_settings',rpc:'configure_pilot_passport_overdue',hint:'前幾週未完成，每個上課日扣；當週不扣。'},
 {id:'level',title:'等級設定',fields:['level_base_xp'],hint:'升下一級需要「基數 × 目前等級」XP。'},
] as const;
export type RewardGroupId=typeof rewardGroups[number]['id'];
export const compactRewardLabels:Record<keyof RewardRules,string>={routine_coins:'每項金幣',routine_xp:'每項 XP',homework_on_time_coins:'準時金幣',homework_late_coins:'補交金幣',homework_missed_coins:'每份扣除金幣',passport_monday_coins:'提早／週一',passport_tuesday_coins:'週二',passport_wednesday_coins:'週三',passport_thursday_coins:'週四',passport_friday_coins:'週五',passport_overdue_daily_coins:'每日扣除金幣',reading_newspaper_coins:'讀報金幣',reading_reflection_coins:'閱讀心得金幣',substitute_coins:'每次金幣',level_base_xp:'升級基數 XP'};
export function visibleRewardGroups(selected:readonly ModuleId[],flags:Record<string,boolean>){return rewardGroups.filter(group=>(group.id!=='level'||moduleEnabled(selected,'levels'))&&(!('module' in group)||moduleEnabled(selected,group.module))&&(!('flag' in group)||flags[group.flag]));}
export function groupRulePatch(id:string,input:Record<string,unknown>):Partial<RewardRules>|null{
 const group=rewardGroups.find(row=>row.id===id);if(!group)return null;
 const entries=group.fields.map(key=>[key,input[key]] as const);if(entries.some(([,value])=>typeof value!=='number'||!Number.isInteger(value)))return null;
 return Object.fromEntries(entries) as Partial<RewardRules>;
}
