import {studentWork,type DebtAssignment,type DebtCheck} from './debts';
import {studentLearning,type PassportPlan,type PassportCheck,type ReadingCheck,type PeriodicSource} from './learning-debts';
import {homeworkStatuses} from './homework';
import {orderDebt,type DebtPreference} from './debt-order';
import type {Term} from './calendar';
export type OverviewItem={id:string;label:string;status:string;kind:'homework'|'passport'|'reading';due?:string};
export function debtOverviewRows(input:{students:readonly {id:string;seat:number;name:string}[];term:Term;cutoff:string;assignments:readonly DebtAssignment[];checks:readonly DebtCheck[];books:readonly {id:string;subject:string;name:string}[];plans:readonly PassportPlan[];passportChecks:readonly PassportCheck[];readingChecks:readonly ReadingCheck[];includeReading:boolean;readingNames?:Record<string,string>;readingKinds?:readonly string[];periodicTasks?:readonly PeriodicSource[];preferences:readonly DebtPreference[];policy?:{enforce_break:boolean;enforce_shop:boolean}}){
 const books=new Map(input.books.map(b=>[b.id,`${b.subject}／${b.name}`]));
 return input.students.map(student=>{
  const work=studentWork(input.assignments,input.checks,student.id,input.cutoff),learning=studentLearning(input.term,input.cutoff,student.id,input.plans,input.passportChecks,input.readingChecks,input.includeReading,input.readingKinds,input.readingNames,input.periodicTasks),preference=input.preferences.find(p=>p.student_id===student.id&&p.term_id===input.term.id);
  const homework=work.all.map(item=>({id:item.id,label:`${books.get(item.workbook_id)??'簿本'} ${item.content}`,status:homeworkStatuses.find(s=>s.id===item.status)?.name??'未交',state:item.status,kind:'homework' as const,due:item.due_day}));
  const passports:OverviewItem[]=learning.passports.map(item=>({...item,kind:'passport'}));
  const reading:OverviewItem[]=learning.reading.map(item=>({...item,kind:'reading'}));
  const defaultOrder:OverviewItem[]=[...homework.filter(item=>item.state!=='completed'),...passports,...reading];
  const ordered=orderDebt<OverviewItem>(defaultOrder,preference?.ordered_keys);
  const learningBlocked=passports.length+reading.length>0;
  return {...student,ordered,defaultOrder,homework,passports,reading,counts:{missing:work.missing,pending:work.pending,correction:work.correction,passport:passports.length,reading:reading.length},blocksBreak:input.policy?.enforce_break!==false&&(work.blocksBreak||learningBlocked),blocksShop:input.policy?.enforce_shop!==false&&(work.blocksShop||learningBlocked),version:preference?.version??0,showMore:preference?.show_more??true};
 });
}
export type DebtOverviewRow=ReturnType<typeof debtOverviewRows>[number];
