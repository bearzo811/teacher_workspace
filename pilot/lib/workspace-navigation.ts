import {moduleEnabled} from './modules';
export type WorkspaceNav={href:string;label:string;group:'daily'|'learning'|'life'|'rewards'|'settings'};
export function workspaceNavigation(selected:readonly string[]|null,flags:Record<string,string|undefined>):WorkspaceNav[]{
 if(selected===null)return [{href:'/workspace/settings',label:'班級與功能設定',group:'settings'}];
 const items:WorkspaceNav[]=[{href:'/workspace/today',label:'今日工作台',group:'daily'}];
 const add=(flag:string,enabled:boolean,href:string,label:string,group:WorkspaceNav['group'])=>{if(flags[flag]==='true'&&enabled)items.push({href,label,group});};
 const has=(id:Parameters<typeof moduleEnabled>[1])=>moduleEnabled(selected,id);
 add('PILOT_CONTACT_BOOK_ENABLED',has('homework'),'/workspace/contact-book','聯絡簿','learning');
 add('PILOT_HOMEWORK_CHECKS_ENABLED',has('homework'),'/workspace/homework','作業檢核','learning');
 add('PILOT_PASSPORTS_ENABLED',has('passport'),'/workspace/passports','護照','learning');
 add('PILOT_READING_ENABLED',has('reading'),'/workspace/reading','閱讀心得','learning');
 add('PILOT_READING_ENABLED',has('reading'),'/workspace/newspaper','讀報','learning');
 if((has('homework')&&flags.PILOT_HOMEWORK_CHECKS_ENABLED==='true')||(has('passport')&&flags.PILOT_PASSPORTS_ENABLED==='true')||(has('reading')&&flags.PILOT_READING_ENABLED==='true'))items.push({href:'/workspace/debts',label:'待完成總覽',group:'learning'});
 add('PILOT_ATTENDANCE_ENABLED',true,'/workspace/attendance','出缺席','life');
 add('PILOT_ROUTINES_ENABLED',has('routines'),'/workspace/routines','每日任務','life');
 add('PILOT_RETURN_DAYS_ENABLED',has('routines'),'/workspace/return-days','返校日','life');
 add('PILOT_DUTY_PLANNER_ENABLED',has('duty'),'/workspace/duty','值日與代班','life');
 add('PILOT_LUNCH_MEDIA_ENABLED',has('duty')||has('routines'),'/workspace/lunch-media','午餐影音','life');
 add('PILOT_CALENDAR_ENABLED',true,'/workspace/calendar','行事曆','life');
 add('PILOT_SHOP_CATALOG_ENABLED',has('rewards'),'/workspace/shop','班級商店','rewards');
 add('PILOT_BACKPACK_ENABLED',has('rewards'),'/workspace/backpacks','學生背包','rewards');
 add('PILOT_REWARD_LEDGER_ENABLED',has('rewards'),'/workspace/rewards','金幣與 XP','rewards');
 items.push({href:'/workspace/settings',label:'班級與功能設定',group:'settings'});return items;
}
export function activeWorkspaceNav(pathname:string,items:WorkspaceNav[]){
 return [...items].sort((a,b)=>b.href.length-a.href.length).find(i=>pathname===i.href||pathname.startsWith(i.href+'/'))?.href??null;
}
