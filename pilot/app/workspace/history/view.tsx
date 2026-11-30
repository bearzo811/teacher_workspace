import React from 'react';
import {passportWeeks} from '../../../lib/passports';
import {readingKinds,readingMonths} from '../../../lib/reading';
import {passportHistoryLabel,readingHistoryLabel,type HistoryStudent,type HistoryPlan,type PassportHistory,type ReadingHistory} from '../../../lib/learning-history';
import type {Term} from '../../../lib/calendar';
export function HistoryMatrices({term,students,plans,passportChecks,readingChecks,passportEnabled,readingEnabled}:{term:Term;students:HistoryStudent[];plans:HistoryPlan[];passportChecks:PassportHistory[];readingChecks:ReadingHistory[];passportEnabled:boolean;readingEnabled:boolean}){
 const passports=new Map(passportChecks.map(r=>[`${r.passport_id}:${r.student_id}:${r.week}`,r.completed])),reading=new Map(readingChecks.map(r=>[`${r.student_id}:${r.kind}:${r.month}`,r.status]));
 const months=readingMonths(term.start_date,term.end_date),cell={border:'1px solid #cbd5e1',padding:8,whiteSpace:'nowrap' as const},name={...cell,position:'sticky' as const,left:0,background:'#f1f5f9'};
 const studentName=(student:HistoryStudent)=>`${student.seat} ${student.name}${student.deleted_at?'（已移除）':''}`;
 return <><p>唯讀查閱，不修改學期、完成狀態、獎勵或下課／商店資格。「未登記」表示找不到這一格的紀錄，不推定為未完成。</p>
 <p>座號與姓名使用目前保存的名冊，包含已移除學生，並非當時的名冊快照；這份表不推定每位學生實際參與該學期。</p>
 {passportEnabled&&<><h2>護照歷史紀錄</h2>{!plans.length&&<p>此學期沒有護照項目。</p>}{plans.map(plan=><section key={plan.id} style={{marginTop:20}}><h3>{plan.name}{plan.archived?'（目前已停用）':''}</h3><div role="region" aria-label={`${plan.name}歷史矩陣`} tabIndex={0} style={{overflowX:'auto'}}><table style={{borderCollapse:'collapse',minWidth:'100%'}}><thead><tr><th style={name}>座號／姓名</th>{passportWeeks(plan.first_week,plan.last_week).map(week=><th key={week} style={cell}>W{week}</th>)}</tr></thead><tbody>{students.map(student=><tr key={student.id}><th style={name}>{studentName(student)}</th>{passportWeeks(plan.first_week,plan.last_week).map(week=><td key={week} style={cell}>{passportHistoryLabel(passports.get(`${plan.id}:${student.id}:${week}`))}</td>)}</tr>)}</tbody></table></div></section>)}</>}
 {readingEnabled&&<><h2>閱讀／讀報歷史紀錄</h2>{!months.length?<p>此學期沒有追蹤月份。</p>:readingKinds.map(kind=><section key={kind.id} style={{marginTop:20}}><h3>{kind.name}</h3><div role="region" aria-label={`${kind.name}歷史矩陣`} tabIndex={0} style={{overflowX:'auto'}}><table style={{borderCollapse:'collapse',minWidth:'100%'}}><thead><tr><th style={name}>座號／姓名</th>{months.map(month=><th key={month} style={cell}>{month.slice(0,7)}</th>)}</tr></thead><tbody>{students.map(student=><tr key={student.id}><th style={name}>{studentName(student)}</th>{months.map(month=><td key={month} style={cell}>{readingHistoryLabel(reading.get(`${student.id}:${kind.id}:${month}`))}</td>)}</tr>)}</tbody></table></div></section>)}</>}
 {!students.length&&<p>目前保存的名冊沒有學生。</p>}</>;
}
