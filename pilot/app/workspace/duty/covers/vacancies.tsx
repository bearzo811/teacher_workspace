import React from 'react';
import type {DutyVacancy} from '../../../../lib/duty-vacancies';
import styles from '../management.module.css';
export function OpenCoverList({rows}:{rows:DutyVacancy[]}){
 if(!rows.length)return null;
 return <section><h2>等待自願代班</h2><p className={styles.secondary}>目前沒有待補同學可自動安排，請同學在電子白板選座號後接班。</p><div className={styles.scroll} role="region" aria-label="尚未有人接下的工作" tabIndex={0}><table className={styles.table}><thead><tr><th scope="col">請假學生</th><th scope="col">需要代班的工作</th><th scope="col">狀態</th></tr></thead><tbody>{rows.map(row=><tr key={row.studentId}><th scope="row">{row.seat} 號 {row.name}</th><td>{row.jobs.join('、')}</td><td>等待同學自願接班</td></tr>)}</tbody></table></div></section>;
}
