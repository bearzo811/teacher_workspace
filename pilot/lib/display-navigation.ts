import {moduleEnabled,type ModuleId} from './modules';
import type {DisplaySettings} from './display-settings';
export type DisplayNavItem={href:string;label:string};
/** One source for the landing destination and the actual bottom tabs. */
export function displayNavigationItems(env:Record<string,string|undefined>,settings:DisplaySettings):DisplayNavItem[]{
 const items:DisplayNavItem[]=[],on=(key:string)=>env[key]==='true';
 if(on('PILOT_DISPLAY_CONTACT_ENABLED'))items.push({href:'/display/contact-book',label:'聯絡簿'});
 if(on('PILOT_DISPLAY_LEARNING_ENABLED'))items.push({href:'/display/learning',label:'定期檢核'});
 if(on('PILOT_CUSTOM_TASKS_ENABLED')&&settings.enabled_modules?.includes('life_tasks'))items.push({href:'/display/custom-tasks',label:'生活任務'});
 if(on('PILOT_DISPLAY_LUNCH_ENABLED'))items.push({href:'/display/lunch',label:'午餐'});
 if(on('PILOT_DISPLAY_OVERVIEWS_ENABLED'))items.push({href:'/display/students',label:'個人資訊'},{href:'/display/debts',label:'待完成作業'},{href:'/display/calendar',label:'行事曆'});
 if(!items.some(item=>item.href==='/display/students')){
  if(on('PILOT_DISPLAY_SHOP_ENABLED'))items.push({href:'/display/shop',label:'商店'});
  if(on('PILOT_DISPLAY_BACKPACK_ENABLED'))items.push({href:'/display/backpack',label:'背包'});
 }
 const has=(id:ModuleId)=>settings.enabled_modules===undefined||moduleEnabled(settings.enabled_modules,id);
 const allowed:Record<string,boolean>={'/display/contact-book':has('contact'),'/display/learning':has('passport')||has('reading')||has('periodic_checks'),'/display/lunch':has('duty')||has('routines'),'/display/students':has('rewards')||has('backpack'),'/display/debts':has('homework')||has('passport')||has('reading')||has('periodic_checks'),'/display/calendar':true,'/display/shop':has('shop'),'/display/backpack':has('backpack')};
 const keys:Record<string,string>={'/display/custom-tasks':'custom','/display/contact-book':'contact','/display/learning':'learning','/display/lunch':'lunch','/display/students':'students','/display/debts':'debts','/display/calendar':'calendar','/display/shop':'students','/display/backpack':'students'};
 return items.filter(item=>allowed[item.href]!==false&&settings.visible_sections.includes(keys[item.href]));
}
