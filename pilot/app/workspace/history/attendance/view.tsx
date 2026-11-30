import React from 'react';
import {attendanceHistoryLabel} from '../../../../lib/attendance-history';
import type {HistoryStudent} from '../../../../lib/learning-history';
export function AttendanceHistoryMatrix({days,students,records}:{days:string[];students:HistoryStudent[];records:{student_id:string;day:string;absent:boolean}[]}){
 const states=new Map(records.map(r=>[`${r.student_id}:${r.day}`,r.absent]));
 const cell={padding:8,border:'1px solid #cbd5e1',whiteSpace:'nowrap' as const},name={...cell,position:'sticky' as const,left:0,background:'#f1f5f9'};
 return <><div role="region" aria-label="每月出缺席歷史矩陣" tabIndex={0} style={{overflowX:'auto'}}><table style={{borderCollapse:'collapse',minWidth:'100%'}}><thead><tr><th style={name}>座號／姓名</th>{days.map(day=><th key={day} style={cell}>{day.slice(5)}</th>)}</tr></thead><tbody>{students.map(s=><tr key={s.id}><th style={name}>{s.seat} {s.name}{s.deleted_at?'（已移除）':''}</th>{days.map(day=><td key={day} style={cell}>{attendanceHistoryLabel(states.get(`${s.id}:${day}`))}</td>)}</tr>)}</tbody></table></div>{!students.length&&<p>目前沒有保存的學生名冊。</p>}</>;
}
