import {dutyJobIssues,type DutyJob} from './duty';
export type DutyRole=Omit<DutyJob,'name'|'group'>&{tasks:string[]};
export type DutyPeriod={id:string;name:string;roles:DutyRole[]};
/** A role is one existing engine job: its entire label moves with one assignee. */
export function dutyPeriods(jobs:readonly DutyJob[]):DutyPeriod[]{
 const result:DutyPeriod[]=[];
 for(const job of jobs){let period=result.find(item=>item.name===job.group);if(!period){period={id:`period-${result.length}`,name:job.group,roles:[]};result.push(period);}period.roles.push({id:job.id,slots:job.slots,weight:job.weight,exclusive:job.exclusive,tasks:job.name.split('＋').map(task=>task.trim())});}
 return result;
}
export function periodJobs(periods:readonly DutyPeriod[]):DutyJob[]{return periods.flatMap(period=>period.roles.map(({tasks,...role})=>({...role,name:tasks.map(task=>task.trim()).join('＋'),group:period.name.trim()})));}
export function periodIssues(periods:readonly DutyPeriod[],students:number):string[]{
 if(!periods.length)return ['請先新增一個工作時段。'];
 const names=new Set<string>();
 for(const period of periods){const name=period.name.trim();if(!name||name.length>40)return ['請填寫每個時段的名稱（最多 40 字）。'];if(names.has(name))return ['時段名稱不能重複，請合併或改名。'];names.add(name);
 if(!period.roles.length)return [`「${name}」尚無工作，請新增工作或移除這個時段。`];
 for(const role of period.roles){if(!role.tasks.length||role.tasks.some(task=>!task.trim()))return [`「${name}」有未填寫的工作，請補上名稱。`];if(role.tasks.map(task=>task.trim()).join('＋').length>60)return [`「${name}」有一組工作名稱超過 60 字，請縮短名稱。`];}
 }
 return dutyJobIssues(periodJobs(periods),students);
}
export const basicDutyTemplate:DutyJob[]=[
 {id:'sweep',name:'掃地',group:'早自習打掃',slots:2,weight:1,exclusive:false},
 {id:'mop',name:'拖地',group:'早自習打掃',slots:2,weight:1,exclusive:false},
 {id:'board',name:'擦黑板',group:'早自習打掃',slots:1,weight:1,exclusive:false},
 {id:'trash',name:'倒垃圾',group:'早自習打掃',slots:1,weight:1,exclusive:false},
];
export const bundledLunchTemplate:DutyJob[]=[
 {id:'lunch-board',name:'擦黑板＋擦餐桶桌',group:'午餐工作',slots:1,weight:3,exclusive:true},
 ...['餐桶（二）＋掃前','餐桶（二）＋拖前','餐桶（二）＋掃中','餐桶車（二）＋拖中','餐桶（四）＋掃後','餐桶（四）＋拖後','餐桶（四）＋倒垃圾','餐桶車（四）＋倒垃圾'].map((name,i)=>({id:`lunch-${i}`,name,group:'午餐工作',slots:1,weight:3,exclusive:false})),
];
