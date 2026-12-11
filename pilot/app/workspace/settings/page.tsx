import {redirect} from 'next/navigation';
import {serverClient} from '../../../lib/supabase';
import {logout} from '../../login/actions';
import {SettingsReview} from './review';
import type {SettingsClass,SettingsCapabilities} from '../../../lib/settings-review';
import LegacySettings from './legacy';
import styles from './review.module.css';
export const dynamic='force-dynamic';
export default async function Settings({searchParams}:{searchParams:Promise<{error?:string;notice?:string}>}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return LegacySettings({searchParams});
 const params=await searchParams;
 let client;try{client=await serverClient();}catch{redirect('/login?error=unavailable');}
 const {data:{user},error}=await client.auth.getUser();if(error||!user)redirect('/login');
 let allowed=false,unavailable=false;if(user.app_metadata.provider==='google'){const result=await client.rpc('register_pilot_teacher');allowed=!result.error&&result.data===true;unavailable=!!result.error;}
 if(process.env.PILOT_DATA_LIFECYCLE_ENABLED==='true'){const lifecycle=await client.rpc('get_pilot_erasure_state');if(lifecycle.error)return <main className={styles.page}><h1>班級狀態暫時無法確認</h1><p role="alert">請重新整理，暫不提供建立或編輯。</p></main>;if(lifecycle.data?.account_pending)redirect('/workspace/privacy');}
 if(!allowed)return <main className={styles.page}><h1>{unavailable?'註冊服務尚未就緒':'目前無法使用此帳號'}</h1><p>請使用可用的 Google 帳號；若帳號已停用，請聯絡管理者。</p><form action={logout}><button>登出／更換帳號</button></form></main>;
 const classes=await client.from('pilot_classes').select('id,name,enabled_modules,modules_configured_at,reading_kinds,reading_kinds_version').is('deleted_at',null),classroom=classes.data?.[0];
 const students=classroom?await client.from('pilot_students').select('id,seat,name,deleted_at').eq('class_id',classroom.id).order('seat'):null;
 if(classes.error||students?.error)return <main className={styles.page}><p role="alert">班級資料無法完整載入，暫不提供建立或修改。</p></main>;
 const enabled=(name:string)=>process.env[name]==='true';
 const caps:SettingsCapabilities={termReuse:enabled('PILOT_TERM_SETUP_COPY_ENABLED'),publicFields:enabled('PILOT_DISPLAY_PUBLIC_FIELDS_ENABLED'),learningPolicy:enabled('PILOT_LEARNING_POLICY_ENABLED'),modules:enabled('PILOT_MODULE_SELECTION_ENABLED'),roster:enabled('PILOT_ROSTER_MANAGEMENT_ENABLED'),calendar:enabled('PILOT_CALENDAR_ENABLED'),displays:enabled('PILOT_DISPLAY_PAIRING_ENABLED'),exports:enabled('PILOT_CLASS_EXPORTS_ENABLED'),pause:enabled('PILOT_CLASS_PAUSE_ENABLED'),privacy:enabled('PILOT_DATA_LIFECYCLE_ENABLED'),workbooks:enabled('PILOT_WORKBOOKS_ENABLED'),readingKinds:enabled('PILOT_READING_KINDS_ENABLED'),rewardValues:enabled('PILOT_REWARD_RULES_ENABLED'),routineRewards:enabled('PILOT_ROUTINE_REWARDS_ENABLED'),homeworkRewards:enabled('PILOT_HOMEWORK_REWARDS_ENABLED'),passportRewards:enabled('PILOT_PASSPORT_REWARDS_ENABLED'),readingRewards:enabled('PILOT_READING_REWARDS_ENABLED'),passportOverdue:enabled('PILOT_PASSPORT_OVERDUE_ENABLED'),homeworkOverdue:enabled('PILOT_HOMEWORK_OVERDUE_ENABLED')};
 return <SettingsReview progressive={enabled('PILOT_PROGRESSIVE_MODULES_ENABLED')} classroom={(classroom??null) as SettingsClass|null} students={students?.data??[]} caps={caps} email={user.email} initialError={params.error?(params.error==='logout'?'登出未完成，請重試。':'未能儲存，請核對最新資料。'):undefined} initialNotice={params.notice==='modules'?'功能選擇已儲存。':undefined} key={`${params.error??''}-${params.notice??''}`}/>;
}
