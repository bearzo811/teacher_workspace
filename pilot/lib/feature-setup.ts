import {featureCatalog,type FeatureId,type SetupFacts,type SetupKey} from './module-catalog';
import {validRange,termWeek,type Term} from './calendar';
export type SetupTerm={id:string;name:string;start_date:string;end_date:string;active:boolean};
export function nextSetupKey(feature:FeatureId,facts:SetupFacts):SetupKey|null{return featureCatalog.find(row=>row.id===feature)!.setup.find(key=>!facts[key])??null;}
export function setupFormValues(step:SetupKey,form:FormData,maxWeek=25):Record<string,string|number>|null{
 const text=(key:string)=>String(form.get(key)??'').trim(),name=text('name');
 if(step==='term'){const start=text('start'),end=text('end');return name&&name.length<=80&&validRange(start,end)&&start>='2000-01-01'&&end<='2100-12-31'?{name,start,end}:null;}
 if(step==='workbook'){const subject=text('subject');return name&&name.length<=40&&subject&&subject.length<=40?{name,subject}:null;}
 if(step==='passport'){const first=text('first'),last=text('last');return name&&name.length<=80&&/^\d{1,2}$/.test(first)&&/^\d{1,2}$/.test(last)&&Number(first)>=1&&Number(last)>=Number(first)&&Number(last)<=Math.min(25,maxWeek)?{name,first:Number(first),last:Number(last)}:null;}
 if(step==='rules'&&form.get('confirm')==='yes')return {confirm:'yes'};
 return null;
}
export function maximumPassportWeek(term:SetupTerm|null){return term?Math.min(25,termWeek(term.end_date,term as Term)??25):25;}
export function featureSetupUrl(feature:FeatureId,preview=false){return `${preview?'/demo':'/workspace'}/features/setup?feature=${feature}`;}
export function withSetupContext(path:string,feature:FeatureId){const url=new URL(path,'https://workspace.invalid');url.searchParams.set('setup',feature);return url.pathname+url.search+url.hash;}
export function featurePreviewUrl(path:string){const route=path.split(/[?#]/)[0];const routes:Record<string,string>={'/workspace/life-tasks':'/demo/task-workspace?kind=routine','/workspace/periodic-checks':'/demo/task-workspace?kind=check','/workspace/checklists':'/demo/checklists','/workspace/collections':'/demo/teacher-tools?kind=collections','/workspace/seating':'/demo/teacher-tools?kind=seating','/workspace/notes':'/demo/teacher-tools?kind=notes','/workspace/grades':'/demo/grades','/workspace/contact-book':'/demo/contact-basic','/workspace/attendance':'/demo/attendance','/workspace/calendar':'/demo/calendar','/workspace/debts':'/demo/debts','/workspace/lunch-media':'/demo/lunch-media','/workspace/homework':'/demo/homework','/workspace/passports':'/demo/passports','/workspace/reading':'/demo/reading','/workspace/routines':'/demo/routines','/workspace/duty':'/demo/duty','/workspace/rewards':'/demo/rewards','/workspace/backpacks':'/demo/backpacks','/workspace/shop':'/demo/shop'};return routes[route]??'/demo/home';}
export function nextContactAssignmentSetup(facts:SetupFacts):SetupKey|null{return !facts.term?'term':!facts.workbook?'workbook':null;}
export function contactAssignmentSetupUrl(day:string,preview=false){return `${featureSetupUrl('contact',preview)}&task=assignment&day=${encodeURIComponent(day)}`;}
export function contactAssignmentResumeUrl(day:string,preview=false){return `${preview?'/demo/contact-basic':'/workspace/contact-book'}?day=${encodeURIComponent(day)}&add=1`;}
