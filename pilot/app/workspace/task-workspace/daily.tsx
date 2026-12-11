import {loadDailyLifeData} from '../../../lib/life-task-overview.server';
import Link from 'next/link';import {type Term} from '../../../lib/calendar';import {type CustomTask} from '../../../lib/custom-tasks';import {RoutineDatePicker} from '../routines/date-picker';import {DailyLifeReview} from './daily-view';import styles from './view.module.css';
export async function DailyLife({room,term,tasks,students,day}:{room:string;term:Term;tasks:CustomTask[];students:{id:string;seat:number;name:string}[];day:string}){
 if(process.env.PILOT_CUSTOM_TASKS_ENABLED!=='true')return <p>生活任務尚未開放。</p>;
 const {error,tasks:visible,checks,absences,contactReady,school,returnDay}=await loadDailyLifeData(room,term,tasks,day);
 return <main className={styles.page}><header className={`${styles.header} ${styles.lifeHeader}`}><h1>生活任務</h1><RoutineDatePicker key={day} day={day}/><Link href={'/workspace/life-tasks?manage=1&day='+day}>管理項目</Link></header><nav className={styles.toolbar}><Link href={'/workspace/attendance?day='+day}>出缺席</Link><Link href="/workspace/history/routines">歷史紀錄</Link></nav>{error?<p role="alert">當日資料未完整載入，請重新整理後再檢核。</p>:visible.length?<DailyLifeReview key={room+day} room={room} day={day} tasks={visible} students={students} checks={checks} absences={absences} contactReady={contactReady}/>:<p>{!school&&!returnDay?'這天不是上課日，未開放生活任務。':'這天沒有安排生活任務，可到「管理項目」新增或調整。'}</p>}</main>;
}
