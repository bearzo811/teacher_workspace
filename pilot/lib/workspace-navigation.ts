import {availableFeatures,featureCatalog,type SetupFacts,featureState} from './module-catalog';
import {moduleEnabled} from './modules';
export type WorkspaceNav={href:string;label:string;group:'daily'|'learning'|'life'|'rewards'|'settings';setup?:boolean;inactive?:boolean};
export function workspaceNavigation(selected:readonly string[]|null,flags:Record<string,string|undefined>):WorkspaceNav[]{
 if(selected===null)return [{href:'/workspace/settings',label:'班級與功能設定',group:'settings'}];
 const items:WorkspaceNav[]=[{href:'/workspace/today',label:'今日工作台',group:'daily'}];

 if(selected.length===1&&selected[0]==='base')return [...items,...(flags.PILOT_GRADES_ENABLED==='true'?[{href:'/workspace/grades',label:'成績登記',group:'learning' as const}]:[]),{href:'/workspace/settings',label:'班級與功能設定',group:'settings'}];
 const add=(flag:string,enabled:boolean,href:string,label:string,group:WorkspaceNav['group'])=>{if(flags[flag]==='true'&&enabled)items.push({href,label,group});};
 const has=(id:Parameters<typeof moduleEnabled>[1])=>moduleEnabled(selected,id);const legacyCustom=has('checklists')&&!has('life_tasks')&&!has('periodic_checks');
 add('PILOT_CONTACT_BOOK_ENABLED',has('contact'),'/workspace/contact-book','聯絡簿','learning');
 add('PILOT_HOMEWORK_CHECKS_ENABLED',has('homework'),'/workspace/homework','作業繳交','learning');
 add('PILOT_CUSTOM_TASKS_ENABLED',has('periodic_checks')||has('passport')||has('reading')||legacyCustom,'/workspace/periodic-checks','定期檢核','learning');

 if((has('homework')&&flags.PILOT_HOMEWORK_CHECKS_ENABLED==='true')||(has('passport')&&flags.PILOT_PASSPORTS_ENABLED==='true')||(has('reading')&&flags.PILOT_READING_ENABLED==='true'))items.push({href:'/workspace/debts',label:'待完成清單',group:'learning'});

 if(flags.PILOT_GRADES_ENABLED==='true')items.push({href:'/workspace/grades',label:'成績登記',group:'learning'});
 add('PILOT_TEACHER_TOOLS_ENABLED',has('collections'),'/workspace/collections','收件清單','life');
 add('PILOT_TEACHER_TOOLS_ENABLED',has('seating'),'/workspace/seating','座位與分組','life');
 add('PILOT_TEACHER_TOOLS_ENABLED',has('notes'),'/workspace/notes','備忘錄','life');
 add('PILOT_ATTENDANCE_ENABLED',true,'/workspace/attendance','出缺席','life');
 add('PILOT_CUSTOM_TASKS_ENABLED',has('life_tasks')||has('routines')||legacyCustom,'/workspace/life-tasks','生活任務','life');
 add('PILOT_DUTY_PLANNER_ENABLED',has('duty'),'/workspace/duty','值日與代班','life');
 add('PILOT_LUNCH_MEDIA_ENABLED',has('duty')||has('routines'),'/workspace/lunch-media','午餐影音','life');
 add('PILOT_CALENDAR_ENABLED',true,'/workspace/calendar','行事曆','life');
 add('PILOT_SHOP_CATALOG_ENABLED',has('shop'),'/workspace/shop','班級商店','rewards');
 add('PILOT_BACKPACK_ENABLED',has('backpack'),'/workspace/backpacks','學生背包','rewards');
 add('PILOT_REWARD_LEDGER_ENABLED',has('rewards'),'/workspace/rewards','金幣與 XP','rewards');
 items.push({href:'/workspace/settings',label:'班級與功能設定',group:'settings'});const priority=['/workspace/today','/workspace/contact-book','/workspace/homework','/workspace/periodic-checks','/workspace/debts','/workspace/grades','/workspace/attendance','/workspace/life-tasks','/workspace/duty','/workspace/calendar','/workspace/collections','/workspace/lunch-media','/workspace/notes','/workspace/seating','/workspace/shop','/workspace/backpacks','/workspace/rewards','/workspace/settings'];return items.sort((a,b)=>priority.indexOf(a.href)-priority.indexOf(b.href));
}
export function activeWorkspaceNav(pathname:string,items:WorkspaceNav[]){
 return [...items].sort((a,b)=>b.href.length-a.href.length).find(i=>pathname===i.href||pathname.startsWith(i.href+'/'))?.href??null;
}

// Keep the full catalog for setup. The sidebar filters inactive items separately.
export function progressiveWorkspaceNavigation(selected:readonly string[],flags:Record<string,string|undefined>,facts:SetupFacts):WorkspaceNav[]{
 const existing=new Set(workspaceNavigation(selected,flags).map(i=>i.href));
 const visible=availableFeatures(flags),all=[...new Set([...selected,...visible])];
 const items=workspaceNavigation(all,flags).filter(item=>item.href==='/workspace/debts'?['homework','passport','reading'].some(id=>moduleEnabled(selected,id as Parameters<typeof moduleEnabled>[1])):item.href==='/workspace/lunch-media'?moduleEnabled(selected,'duty')||moduleEnabled(selected,'routines'):true);
 return items.map(item=>{const feature=featureCatalog.find(row=>row.href===item.href&&row.id!=='levels');if(!feature)return item;const state=featureState(feature.id,selected,facts);return state==='ready'||(state==='not_added'&&existing.has(item.href))?item:{...item,href:`/workspace/features/setup?feature=${feature.id}`,inactive:state==='not_added',setup:state==='setting_up'};});
}

export function isSidebarTool(item:WorkspaceNav){
 return /\/(grades|attendance|calendar)$/.test(item.href);
}
export function sidebarItems(source:WorkspaceNav[],focused:boolean,tools:string[]):WorkspaceNav[]{
 if(focused)return source.flatMap((item):WorkspaceNav[]=>item.group==='daily'?[item]:
   item.label==='聯絡簿'&&!item.inactive?[{...item,group:'daily'}]:[]);
 return source.filter(item=>!item.inactive&&(!isSidebarTool(item)||tools.includes(item.href)));
}
