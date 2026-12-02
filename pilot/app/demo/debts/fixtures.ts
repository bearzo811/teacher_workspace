import {debtOverviewRows} from '../../../lib/debt-overview';
import type {DebtPreference} from '../../../lib/debt-order';
import type {DebtAssignment} from '../../../lib/debts';
export const term={id:'demo-term',name:'示範上學期',start_date:'2026-08-31',end_date:'2027-01-20',active:true};
export const day='2026-12-02';
const students=Array.from({length:9},(_,i)=>({id:`demo-${i+1}`,seat:i+1,name:`示範學生${String(i+1).padStart(2,'0')}`}));
const assignments:DebtAssignment[]=[{id:'math',workbook_id:'math-book',content:'34–35 頁',contact_day:'2026-12-01',due_day:day,blocks_break:true,blocks_shop:true},{id:'chinese',workbook_id:'chinese-book',content:'第六課 12–15 頁',contact_day:'2026-11-30',due_day:'2026-12-01',blocks_break:true,blocks_shop:true},{id:'signature',workbook_id:'notice-book',content:'戶外教育回條簽名',contact_day:'2026-11-27',due_day:'2026-11-30',blocks_break:false,blocks_shop:true}];
const books=[{id:'math-book',subject:'數學',name:'數學習作'},{id:'chinese-book',subject:'國語',name:'國語習作'},{id:'notice-book',subject:'其他',name:'回條'}];
const checks=students.flatMap((student,i)=>assignments.map((a,j)=>({assignment_id:a.id,student_id:student.id,status:i===0?'completed':i===1?(j===2?'missing':'completed'):(['missing','pending','correction','completed'] as const)[(i+j)%4]})));
const plans=[{id:'demo-passport',name:'國語護照',first_week:14,last_week:14,archived:false}];
const passportChecks=students.map((student,i)=>({passport_id:'demo-passport',student_id:student.id,week:14,completed:i<2||i%3===0}));
const readingChecks=students.flatMap((student,i)=>['2026-09-01','2026-10-01','2026-11-01'].flatMap(month=>['newspaper','reflection'].map(kind=>({student_id:student.id,kind,month,status:i>1&&month==='2026-11-01'&&kind==='reflection'?'not_started':'completed'}))));

export function demoDebtRows(preferences:DebtPreference[]=[]){return debtOverviewRows({students,term,cutoff:day,assignments,checks,books,plans,passportChecks,readingChecks,includeReading:true,preferences});}
