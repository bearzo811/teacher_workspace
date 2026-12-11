import {moduleEnabled,type ModuleId} from './modules';
export type SettingsClass={id:string;name:string;enabled_modules:ModuleId[];modules_configured_at:string|null;reading_kinds?:string[]|null;reading_kinds_version?:number};
export type SettingsCapabilities={learningPolicy?:boolean;termReuse?:boolean;publicFields?:boolean;modules:boolean;roster:boolean;calendar:boolean;displays:boolean;exports:boolean;pause:boolean;privacy:boolean;workbooks:boolean;readingKinds:boolean;rewardValues:boolean;routineRewards:boolean;homeworkRewards:boolean;passportRewards:boolean;readingRewards:boolean;passportOverdue:boolean;homeworkOverdue:boolean};
export function settingsRewardLinks(selected:readonly ModuleId[],caps:SettingsCapabilities){
 if(!moduleEnabled(selected,'rewards'))return [];
 const links=[{enabled:caps.rewardValues,name:'金幣與 XP 數值',href:'/workspace/rewards/rules',group:'values'},
 {enabled:caps.routineRewards&&moduleEnabled(selected,'routines'),name:'每日任務獎勵',href:'/workspace/rewards/automation',group:'completion'},
 {enabled:caps.homeworkRewards&&moduleEnabled(selected,'homework'),name:'作業完成獎勵',href:'/workspace/rewards/homework-automation',group:'completion'},
 {enabled:caps.passportRewards&&moduleEnabled(selected,'passport'),name:'護照完成獎勵',href:'/workspace/rewards/passport-automation',group:'completion'},
 {enabled:caps.readingRewards&&moduleEnabled(selected,'reading'),name:'讀報／閱讀獎勵',href:'/workspace/rewards/reading-automation',group:'completion'},
 {enabled:caps.passportOverdue&&moduleEnabled(selected,'passport'),name:'護照逾期扣點',href:'/workspace/rewards/passport-overdue',group:'overdue'},
 {enabled:caps.homeworkOverdue&&moduleEnabled(selected,'homework'),name:'作業未交扣點',href:'/workspace/rewards/homework-overdue',group:'overdue'}];
 return links.filter(link=>link.enabled);
}
