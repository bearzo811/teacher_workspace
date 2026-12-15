import Link from 'next/link';
import {TeacherReminders} from '../tools/reminders';
import {workspaceContext} from '../../../lib/workspace-context';
import {WelcomeGuide} from '../onboarding/welcome';
import {moduleEnabled} from '../../../lib/modules';
import {redirect} from 'next/navigation';
import TodayDetails from './details/page';
import {workspaceData} from './data';
import {WorkspaceQueue} from './queue';
import {DaySummary} from './summary';
import {todayStyles as styles} from '../appearance';
export const dynamic='force-dynamic';
export default async function Today({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
 const params=await searchParams;
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return TodayDetails({searchParams:Promise.resolve(params)});
 const data=await workspaceData(params);
 let welcomeRevision=0;
 if(process.env.PILOT_DEVELOPER_CONSOLE_ENABLED==='true'&&data.classroom){const {client}=await workspaceContext();const revision=await client.rpc('get_pilot_welcome_revision');if(!revision.error&&Number.isSafeInteger(revision.data)&&revision.data>0)welcomeRevision=revision.data;}
 if(data.coreError)return <main className={styles.main}><h1>今日工作台</h1><p role="alert">班級或名冊未能完整載入，暫不提供待辦操作或統計。請重新整理後再試。</p><Link href="/workspace/settings">前往班級設定</Link></main>;
 if(!data.classroom)redirect('/workspace/settings');
 if(process.env.PILOT_PROGRESSIVE_MODULES_ENABLED==='true'&&process.env.PILOT_CALENDAR_ENABLED==='true'&&data.summary?.termName===null&&data.classroom.enabled_modules.includes('contact'))redirect('/first-term');
 if(process.env.PILOT_PROGRESSIVE_MODULES_ENABLED==='true'&&data.classroom.enabled_modules.every(id=>id==='base'))return <main className={styles.main}><h1>你的工作台準備好了</h1><p>依需要加入功能，學生名單已經準備好了。</p><div className={styles.taskActions}><Link className={styles.primaryLink} href="/workspace/features">＋加入功能</Link></div><TeacherReminders/></main>;
 return <main className={styles.main}>{params.welcome==='1'?<h1>今日工作台</h1>:<header className={styles.pageHeading}><div><p className={styles.eyebrow}>{data.summary?.day} · {data.summary?.week?`第 ${data.summary.week} 週`:data.summary?.termName??'尚無啟用學期'}</p><h1>今天，從這裡開始</h1><p className={styles.muted}>先處理需要你確認的事，再回到班級日常。</p></div>{(data.summary?.homeworkEnabled||process.env.PILOT_PROGRESSIVE_MODULES_ENABLED==='true'&&moduleEnabled(data.classroom.enabled_modules,'contact'))&&<Link className={styles.primaryLink} href="/workspace/contact-book">寫聯絡簿</Link>}</header>}<WelcomeGuide revision={welcomeRevision} key={`${data.classroom.id}:${welcomeRevision}`} classId={data.classroom.id} initialOpen={params.welcome==='1'||params.guide==='1'} contactEnabled={Boolean(data.summary?.homeworkEnabled||process.env.PILOT_PROGRESSIVE_MODULES_ENABLED==='true'&&moduleEnabled(data.classroom.enabled_modules,'contact'))} progressive={process.env.PILOT_PROGRESSIVE_MODULES_ENABLED==='true'} displayReady={process.env.PILOT_DISPLAY_PAIRING_ENABLED==='true'}/><div className={styles.layout}><WorkspaceQueue key={data.classroom.id} groups={data.groups} classId={data.classroom.id} params={params}/>{data.summary&&<DaySummary data={data.summary}/>}</div><TeacherReminders/></main>;
}
