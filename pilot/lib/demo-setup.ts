import {validRange} from './calendar';
import type {SetupFacts,SetupKey} from './module-catalog';
export type DemoSetup={term?:{name:string;start:string;end:string};workbooks?:{subject:string;name:string}[];passports?:{name:string;first:number;last:number}[];rulesConfirmed?:boolean;dutyPublished?:boolean};
export function validDemoSetup(value:unknown):value is DemoSetup{
 try{if(!value||typeof value!=='object'||Array.isArray(value))return false;const v=value as DemoSetup;
 const text=(input:unknown,max:number)=>typeof input==='string'&&input.trim().length>0&&input.length<=max;
 if(v.term&&(!text(v.term.name,80)||typeof v.term.start!=='string'||typeof v.term.end!=='string'||!validRange(v.term.start,v.term.end)))return false;
 if(v.workbooks&&(!Array.isArray(v.workbooks)||v.workbooks.length>200||v.workbooks.some(row=>!text(row.name,40)||!text(row.subject,40))))return false;
 if(v.passports&&(!Array.isArray(v.passports)||v.passports.length>20||v.passports.some(row=>!text(row.name,80)||!Number.isInteger(row.first)||!Number.isInteger(row.last)||row.first<1||row.last<row.first||row.last>25)))return false;
 return ['rulesConfirmed','dutyPublished'].every(key=>!(key in v)||typeof v[key as keyof DemoSetup]==='boolean');}catch{return false;}
}
export function demoSetupFacts(room:{students:string[];setup?:DemoSetup}|null):SetupFacts{return {roster:!!room?.students.length,term:!!room?.setup?.term,workbook:!!room?.setup?.workbooks?.length,passport:!!room?.setup?.passports?.length,rules:room?.setup?.rulesConfirmed===true,duty:room?.setup?.dutyPublished===true};}
export function applyDemoSetup(previous:DemoSetup|undefined,step:SetupKey,values:Record<string,string|number>):DemoSetup{
 const setup={...previous};if(step==='term')setup.term={name:String(values.name),start:String(values.start),end:String(values.end)};if(step==='workbook')setup.workbooks=[...(setup.workbooks??[]),{subject:String(values.subject),name:String(values.name)}];if(step==='passport')setup.passports=[...(setup.passports??[]),{name:String(values.name),first:Number(values.first),last:Number(values.last)}];if(step==='rules')setup.rulesConfirmed=true;return setup;
}
