import {redirect} from 'next/navigation';
import {serverClient} from '../../../lib/supabase';
import {moduleEnabled} from '../../../lib/modules';
import {rewardDisplay} from '../../../lib/rewards';
import {defaultRewardRules,validRewardRules} from '../../../lib/reward-rules';
import type {LedgerStudent,LedgerEntry} from '../../../lib/reward-ledger-review';
import LegacyRewards from './legacy';
import {LedgerReview} from './review';
import styles from './review.module.css';
export const dynamic='force-dynamic';
export default async function Rewards({searchParams}:{searchParams:Promise<{student?:string;notice?:string;error?:string}>}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return LegacyRewards({searchParams});
 if(process.env.PILOT_REWARD_LEDGER_ENABLED!=='true')redirect('/workspace');
 const params=await searchParams,client=await serverClient(),auth=await client.auth.getUser();if(auth.error||!auth.data.user)redirect('/login');
 const classes=await client.from('pilot_classes').select('id,enabled_modules'),room=classes.data?.[0];if(!classes.error&&!room)redirect('/workspace');
 if(classes.error)return <main className={styles.page}><p role="alert">班級暫時無法載入。</p></main>;
 if(!moduleEnabled(room!.enabled_modules,'rewards'))return <main className={styles.page}><p>請先開啟金幣與商店模組。</p></main>;
 const [students,balances,rules]=await Promise.all([client.from('pilot_students').select('id,seat,name').eq('class_id',room!.id).is('deleted_at',null).order('seat'),client.from('pilot_reward_balances').select('student_id,coin_net,xp_total').eq('class_id',room!.id),process.env.PILOT_REWARD_RULES_ENABLED==='true'?client.from('pilot_reward_rules').select('rules').eq('class_id',room!.id).maybeSingle():null]);
 const config=rules?.data?.rules??defaultRewardRules,rows=(students.data??[]).map(student=>{const raw=balances.data?.find(row=>row.student_id===student.id),value=rewardDisplay(raw?.coin_net,raw?.xp_total);return value?{...student,coins:value.coins,xp:value.xp}:null;});
 if(students.error||balances.error||rules?.error||!validRewardRules(config)||rows.some(row=>!row))return <main className={styles.page}><p role="alert">餘額無法完整載入，暫不提供調整。</p></main>;
 const selected=params.student?students.data?.find(row=>row.id===params.student):null;if(params.student&&!selected)return <main className={styles.page}><p role="alert">找不到此班使用中的學生。</p></main>;
 const ledger=selected?await client.from('pilot_reward_ledger').select('id,coin_delta,xp_delta,reason,created_at').eq('class_id',room!.id).eq('student_id',selected.id).order('created_at',{ascending:false}).order('id').limit(100):null;
 if(ledger?.error)return <main className={styles.page}><p role="alert">帳本暫時無法載入。</p></main>;
 return <LedgerReview levels={moduleEnabled(room!.enabled_modules,'levels')} shop={moduleEnabled(room!.enabled_modules,'shop')} backpack={moduleEnabled(room!.enabled_modules,'backpack')} key={selected?.id??'all'} classId={room!.id} students={rows as LedgerStudent[]} baseXp={config.level_base_xp} defaultRules={!rules?.data} initialStudent={selected?.id} initialEntries={ledger?.data as LedgerEntry[]|undefined}/>;
}
