import Link from 'next/link';
import {redirect} from 'next/navigation';
import TodayDetails from './details/page';
import {workspaceData} from './data';
import {WorkspaceQueue} from './queue';
import {DaySummary} from './summary';
import styles from '../workspace.module.css';
export const dynamic='force-dynamic';
export default async function Today({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
 const params=await searchParams;
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return TodayDetails({searchParams:Promise.resolve(params)});
 const data=await workspaceData(params);
 if(data.coreError)return <main className={styles.main}><h1>今日工作台</h1><p role="alert">班級或名冊未能完整載入，暫不提供待辦操作或統計。請重新整理後再試。</p><Link href="/workspace/settings">前往班級設定</Link></main>;
 if(!data.classroom)redirect('/workspace/settings');
 return <main className={styles.main}><header className={styles.pageHeading}><div><p className={styles.eyebrow}>{data.summary?.day} · {data.summary?.week?`第 ${data.summary.week} 週`:data.summary?.termName??'尚無啟用學期'}</p><h1>今天，從這裡開始</h1><p className={styles.muted}>先處理需要你確認的事，再回到班級日常。</p></div>{data.summary?.homeworkEnabled&&<Link className={styles.primaryLink} href="/workspace/contact-book">寫聯絡簿</Link>}</header><div className={styles.layout}><WorkspaceQueue key={data.classroom.id} groups={data.groups} classId={data.classroom.id} params={params}/>{data.summary&&<DaySummary data={data.summary}/>}</div></main>;
}
