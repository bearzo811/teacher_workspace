import React from 'react';
import type {MakeupReview} from '../../../lib/duty-reviews';
import styles from './management.module.css';
export function RepaymentQueue({records}:{records:MakeupReview[]}){
 const pending=records.filter(row=>row.status==='pending'||row.status==='scheduled').sort((a,b)=>(a.created_at??a.source_day).localeCompare(b.created_at??b.source_day)||a.id.localeCompare(b.id));
 return <section aria-labelledby="repayment-title"><h2 id="repayment-title">待補佇列</h2>{pending.length?<div className={styles.scroll} tabIndex={0} role="region" aria-label="待補佇列，可橫向捲動"><table className={styles.table}><thead><tr><th scope="col">順位</th><th scope="col">學生</th><th scope="col">欠的工作</th><th scope="col">狀態</th></tr></thead><tbody>{pending.map((row,index)=><tr key={row.id}><td>{index+1}</td><th scope="row" className={styles.queueStudent}>{row.student_name}</th><td>{row.job_name}<p className={styles.date}>{row.source_day}</p></td><td>{row.auto_day?'今天補做中':row.status==='scheduled'?'已有安排':'等待代班'}</td></tr>)}</tbody></table></div>:<p>沒有待補工作。</p>}</section>;
}
