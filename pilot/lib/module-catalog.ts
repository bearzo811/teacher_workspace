import {moduleEnabled,type ModuleId} from './modules';
export const featureCatalog=[
 {id:"life_tasks",name:"生活任務",description:"打掃、刷牙及自己新增的生活習慣。",href:"/workspace/life-tasks",requires:[],setup:["roster","term"]},
 {id:"periodic_checks",name:"定期檢核",description:"每週背誦、閱讀、讀報及其他週期檢核。",href:"/workspace/periodic-checks",requires:[],setup:["roster","term"]},
 {id:"checklists",name:"自訂任務與檢核",description:"自訂生活習慣、週期與家長確認。",href:"/workspace/checklists",requires:[],setup:["roster","term"]},
 {id:"collections",name:"收件清單",description:"追蹤回條、物品與收費，不列入作業限制。",href:"/workspace/collections",requires:[],setup:["roster"]},
 {id:"seating",name:"座位與分組",description:"安排座位、分組並列印。",href:"/workspace/seating",requires:[],setup:["roster"]},
 {id:"notes",name:"追蹤備忘",description:"老師私密紀錄與追蹤日期。",href:"/workspace/notes",requires:[],setup:[]},
 {id:'contact',name:'聯絡簿',description:'寫作業、叮嚀與每日聯絡事項。',href:'/workspace/contact-book',requires:[],setup:[]},
 {id:'homework',name:'作業檢核',description:'知道誰沒交、誰還沒訂正。',href:'/workspace/homework',requires:[],setup:['roster','term','workbook']},
 {id:'passport',name:'每週檢核',description:'追蹤背誦、護照等每週任務。',href:'/workspace/passports',requires:[],setup:['roster','term','passport']},
 {id:'reading',name:'閱讀／讀報',description:'分別記錄閱讀心得與讀報。',href:'/workspace/reading',requires:[],setup:['roster','term']},
 {id:'routines',name:'生活任務',description:'記錄打掃、刷牙等完成情況。',href:'/workspace/routines',requires:[],setup:['roster','term']},
 {id:'duty',name:'值日分工',description:'公平輪流分配班級工作。',href:'/workspace/duty',requires:[],setup:['roster','term','duty']},
 {id:'rewards',name:'金幣獎勵',description:'手動給金幣，或自行開啟完成獎勵。',href:'/workspace/rewards',requires:[],setup:['roster']},
 {id:'levels',name:'XP 與等級',description:'用經驗值累積學生等級。',href:'/workspace/rewards',requires:['rewards'],setup:['roster']},
 {id:'backpack',name:'學生背包',description:'贈送獎品，處理學生使用申請。',href:'/workspace/backpacks',requires:[],setup:['roster']},
 {id:'shop',name:'班級商店',description:'讓學生用金幣購買商品並放入背包。',href:'/workspace/shop',requires:['rewards','backpack'],setup:['roster','rules']},
] as const;
export type FeatureId=typeof featureCatalog[number]['id'];
export type SetupKey='roster'|'term'|'workbook'|'passport'|'duty'|'rules';
export type SetupFacts=Record<SetupKey,boolean>;
export function featureDependencies(id:FeatureId):FeatureId[]{const result=new Set<FeatureId>();function add(key:FeatureId){for(const dependency of featureCatalog.find(row=>row.id===key)!.requires){if(!result.has(dependency)){result.add(dependency);add(dependency);}}}add(id);return [...result];}
export function canonicalModules(selected:readonly string[]):FeatureId[]{return featureCatalog.filter(row=>moduleEnabled(selected,row.id)).map(row=>row.id);}
export function changeFeature(selected:readonly string[],id:FeatureId,add:boolean):ModuleId[]{const next=new Set(canonicalModules(selected));if(add){next.add(id);for(const key of featureDependencies(id))next.add(key);}else{next.delete(id);for(const row of featureCatalog)if(featureDependencies(row.id).includes(id))next.delete(row.id);}if(add&&id==='life_tasks'){next.add('routines');next.add('checklists');}if(add&&id==='periodic_checks')next.add('checklists');if(!add&&id==='life_tasks')next.delete('routines');if(!add&&id==='periodic_checks'){next.delete('passport');next.delete('reading');}if(!add&&['life_tasks','periodic_checks'].includes(id)&&!next.has('life_tasks')&&!next.has('periodic_checks'))next.delete('checklists');return ['base',...featureCatalog.filter(row=>next.has(row.id)).map(row=>row.id)];}
export function featureState(id:FeatureId,selected:readonly string[],facts:SetupFacts){if(!moduleEnabled(selected,id))return 'not_added' as const;return featureCatalog.find(row=>row.id===id)!.setup.every(key=>facts[key])?'ready' as const:'setting_up' as const;}
export const setupSteps:Record<SetupKey,{title:string;href:string}>={roster:{title:'加入學生名單',href:'/workspace/settings#roster'},term:{title:'設定學期與上課日',href:'/workspace/calendar'},workbook:{title:'加入作業簿本',href:'/workspace/workbooks'},passport:{title:'建立每週檢核項目',href:'/workspace/passports'},duty:{title:'設定工作並發布班表',href:'/workspace/duty?mode=settings'},rules:{title:'確認獎勵數值',href:'/workspace/rewards/rules'}};
export function nextFeatureStep(id:FeatureId,facts:SetupFacts){const step=featureCatalog.find(row=>row.id===id)!.setup.find(key=>!facts[key]);return step?setupSteps[step]:null;}
// Public IDs are persisted; never accept UI labels as module identifiers.
export const featureIds=featureCatalog.map(row=>row.id) as ModuleId[];
export function availableFeatures(flags:Record<string,string|undefined>):FeatureId[]{
 const required:Record<FeatureId,string[]>={life_tasks:["PILOT_CUSTOM_TASKS_ENABLED","PILOT_ROUTINES_ENABLED"],periodic_checks:["PILOT_CUSTOM_TASKS_ENABLED"],checklists:["PILOT_CUSTOM_TASKS_ENABLED"],collections:['PILOT_TEACHER_TOOLS_ENABLED'],seating:['PILOT_TEACHER_TOOLS_ENABLED'],notes:['PILOT_TEACHER_TOOLS_ENABLED'],contact:['PILOT_CONTACT_BOOK_ENABLED'],homework:['PILOT_HOMEWORK_CHECKS_ENABLED','PILOT_WORKBOOKS_ENABLED','PILOT_CALENDAR_ENABLED'],passport:['PILOT_PASSPORTS_ENABLED','PILOT_CALENDAR_ENABLED'],reading:['PILOT_READING_ENABLED','PILOT_CALENDAR_ENABLED'],routines:['PILOT_ROUTINES_ENABLED','PILOT_CALENDAR_ENABLED'],duty:['PILOT_DUTY_PLANNER_ENABLED','PILOT_CALENDAR_ENABLED'],rewards:['PILOT_REWARD_LEDGER_ENABLED'],levels:['PILOT_REWARD_LEDGER_ENABLED','PILOT_REWARD_RULES_ENABLED'],backpack:['PILOT_BACKPACK_ENABLED','PILOT_SHOP_CATALOG_ENABLED'],shop:['PILOT_SHOP_CATALOG_ENABLED','PILOT_PURCHASE_ENGINE_ENABLED','PILOT_BACKPACK_ENABLED','PILOT_REWARD_RULES_ENABLED','PILOT_REWARD_LEDGER_ENABLED']};
 return featureCatalog.filter(row=>!['checklists','passport','reading','routines'].includes(row.id)&&required[row.id].every(flag=>flags[flag]==='true')).map(row=>row.id);
}
