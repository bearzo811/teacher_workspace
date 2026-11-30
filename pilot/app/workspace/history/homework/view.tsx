import React from 'react';
import {homeworkHistoryLabel} from '../../../../lib/learning-history';
export type HistoricalAssignment={id:string;workbook_id:string;content:string;contact_day:string;due_day:string;archived:boolean};
export function HomeworkHistoryTable({assignments,books,checks}:{assignments:HistoricalAssignment[];books:{id:string;subject:string;name:string;archived:boolean}[];checks:{assignment_id:string;status:string}[]}){
 const states=new Map(checks.map(c=>[c.assignment_id,c.status])),catalog=new Map(books.map(b=>[b.id,b]));
 const cell={padding:10,border:'1px solid #cbd5e1',verticalAlign:'top' as const};
 return <div role="region" aria-label="學生歷史作業紀錄" tabIndex={0} style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse'}}><thead><tr>{['聯絡簿日期','繳交日期','作業','保存狀態'].map(t=><th key={t} style={cell}>{t}</th>)}</tr></thead><tbody>{assignments.map(a=>{const book=catalog.get(a.workbook_id);return <tr key={a.id}><td style={cell}>{a.contact_day}</td><td style={cell}>{a.due_day}</td><td style={{...cell,overflowWrap:'anywhere'}}>{book?`${book.subject}／${book.name}`:'簿本資料需檢查'} {a.content}{a.archived&&<strong>（作業已移除）</strong>}{book?.archived&&<span>（簿本已停用）</span>}</td><td style={cell}>{homeworkHistoryLabel(states.get(a.id))}</td></tr>;})}</tbody></table>{!assignments.length&&<p>這個學期沒有保存的作業。</p>}</div>;
}
