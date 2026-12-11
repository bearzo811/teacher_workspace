'use client';
import React from 'react';
import {MatrixScroll} from '../homework/matrix-scroll';
import {BinaryLearningCell} from '../task-workspace/binary-cell';
import {readingKinds,readingMonthOverdue} from '../../../lib/reading';
import {saveReadingInline,type ReadingResult} from './review-action';
import styles from './review.module.css';
export type ReadingRecord={student_id:string;kind:string;month:string;status:string};
type ReadingProps={classId:string;termId:string;students:{id:string;seat:number;name:string}[];months:string[];checks:ReadingRecord[];today:string;names?:Record<string,string>;preview?:boolean;simulateFailure?:boolean};
export function ReadingReview({kind='reflection',...props}:ReadingProps&{kind?:'newspaper'|'reflection'}){return <ReadingSections {...props} kinds={[kind]}/>;}

function ReadingCell({classId,termId,student,month,kind,itemName,initial,preview,simulateFailure}:{classId:string;termId:string;student:{id:string;seat:number;name:string};month:string;kind:string;itemName?:string;initial:string;preview:boolean;simulateFailure:boolean}){
 async function save(status:string){const form=new FormData();Object.entries({classId,termId,studentId:student.id,month,kind,status}).forEach(([key,value])=>form.set(key,value));return preview?new Promise<ReadingResult>(resolve=>setTimeout(()=>resolve(simulateFailure?{ok:false,message:'示範儲存失敗，原狀態保留。'}:{ok:true,message:'已儲存（示範）。'}),350)):saveReadingInline(form);}
 return <BinaryLearningCell initial={initial==='completed'} label={`${student.seat} 號 ${student.name}，${month.slice(0,7)} ${itemName??readingKinds.find(item=>item.id===kind)?.name}`} onSave={completed=>save(completed?'completed':'not_started')}/>;
}

export function ReadingSections({kinds,classId,termId,students,months,checks,today,names,preview=false,simulateFailure=false}:ReadingProps&{kinds:('newspaper'|'reflection')[]}){
 const selected=readingKinds.filter(item=>kinds.includes(item.id)).map(item=>({...item,name:names?.[item.id]??item.name}));
 if(!selected.length)return <p>尚未開啟閱讀項目，可在「調整閱讀項目」選擇需要的功能。</p>;
 if(!students.length)return <p>班級尚無使用中學生。</p>;
 if(!months.length)return <p>此學期沒有需要追蹤的月份。</p>;
 return <MatrixScroll completion={false} label="閱讀與讀報" regionLabel="閱讀與讀報檢核矩陣，可橫向捲動，學生欄固定" scrollClassName={styles.scroll}><table className={styles.table}><caption className={styles.screenReader}>共用學生欄，依項目與月份檢核。空格為未完成，打勾為完成，再按一次取消。</caption><colgroup span={1}/>{selected.map(kind=><colgroup key={kind.id} span={months.length}/>)}<thead><tr><th rowSpan={2} scope="col" className={styles.studentHeader}>學生</th>{selected.map(kind=><th key={kind.id} colSpan={months.length} scope="colgroup" className={styles.groupHeading}>{kind.name}</th>)}</tr><tr>{selected.flatMap(kind=>months.map((month,index)=><th scope="col" key={`${kind.id}:${month}`} className={index===0?styles.groupStart:undefined}>{month.slice(0,7)}<small>{readingMonthOverdue(month,today)?'已到期':'尚未到期'}</small></th>))}</tr></thead><tbody>{students.map(student=><tr key={student.id}><th scope="row" className={styles.studentCell}><span className={styles.seat}>{student.seat}</span>{student.name}</th>{selected.flatMap(kind=>months.map((month,index)=><td key={`${kind.id}:${month}`} className={index===0?styles.groupStart:undefined}><ReadingCell classId={classId} termId={termId} student={student} month={month} kind={kind.id} itemName={kind.name} initial={checks.find(check=>check.student_id===student.id&&check.kind===kind.id&&check.month===month)?.status??'not_started'} preview={preview} simulateFailure={simulateFailure}/></td>))}</tr>)}</tbody></table></MatrixScroll>;
}
