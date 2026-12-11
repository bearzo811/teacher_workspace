import {CustomTaskRewards} from './custom-task-rewards';import type {CustomTask} from '../../../../lib/custom-tasks';
import Link from 'next/link';
import {redirect} from 'next/navigation';
import {serverClient} from '../../../../lib/supabase';
import {moduleEnabled} from '../../../../lib/modules';
import {defaultRewardRules,rewardRuleFields,validRewardRules} from '../../../../lib/reward-rules';
import {rewardGroups,visibleRewardGroups} from '../../../../lib/reward-settings';
import {activeReadingKinds} from '../../../../lib/reading-kinds';
import {RuleSection} from './section';
import Legacy from './legacy';
import styles from './settings.module.css';
export const dynamic='force-dynamic';
export default async function RewardSettings({searchParams}:{searchParams:Promise<{notice?:string;error?:string}>}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return Legacy({searchParams});
 if(process.env.PILOT_REWARD_RULES_ENABLED!=='true')redirect('/workspace');
 const client=await serverClient(),auth=await client.auth.getUser();if(auth.error||!auth.data.user)redirect('/login');
 const rooms=await client.from('pilot_classes').select('id,name,enabled_modules,reading_kinds'),room=rooms.data?.[0];if(!rooms.error&&!room)redirect('/workspace');
 if(rooms.error)return <main className={styles.page}><p role="alert">班級無法載入，請重新整理。</p></main>;
 if(!moduleEnabled(room!.enabled_modules,'rewards'))return <main className={styles.page}><p>請先在班級設定選用金幣與商店。</p><Link href="/workspace/settings">班級與功能設定</Link></main>;
 const flags=Object.fromEntries(rewardGroups.filter(group=>'flag' in group).map(group=>['flag' in group?group.flag:'', 'flag' in group&&process.env[group.flag]==='true']));
 const groups=visibleRewardGroups(room!.enabled_modules,flags);
 const [current,history,...switches]=await Promise.all([
 client.from('pilot_reward_rules').select('version,rules').eq('class_id',room!.id).maybeSingle(),
 client.from('pilot_reward_rule_history').select('version,rules,confirmed_at').eq('class_id',room!.id).order('version',{ascending:false}).limit(20),
 ...groups.map(group=>'table' in group?client.from(group.table).select('enabled').eq('class_id',room!.id).maybeSingle():Promise.resolve(null)),
 ]);
 const term=await client.from('pilot_terms').select('id').eq('class_id',room!.id).eq('active',true).maybeSingle(),custom=term.data&&process.env.PILOT_CUSTOM_TASKS_ENABLED==='true'?await client.from('pilot_custom_tasks').select('*').eq('class_id',room!.id).eq('term_id',term.data.id).is('source_type',null).eq('archived',false).order('name').limit(501):null;
 const rules=current.data?.rules??defaultRewardRules;
 if(term.error||custom?.error||(custom?.data?.length??0)>500||current.error||history.error||switches.some(row=>row?.error)||!validRewardRules(rules))return <main className={styles.page}><h1>獎勵設定</h1><p role="alert">設定未能完整載入，暫不提供儲存。請重新整理。</p></main>;
 const section=(group:typeof groups[number])=><RuleSection key={group.id} id={group.id} classId={room!.id} version={current.data?.version??0} rules={rules} enabled={switches[groups.indexOf(group)]?.data?.enabled} readingKinds={activeReadingKinds(room!.reading_kinds)} levels={moduleEnabled(room!.enabled_modules,'levels')}/>;
 return <main className={styles.page}><nav className={styles.links}><Link href="/workspace/settings">← 班級設定</Link><Link href="/workspace/rewards">金幣與 XP 帳本</Link></nav><h1>獎勵設定</h1><p className={styles.hint}>數值與開關分開儲存，不回算舊紀錄。</p>{!current.data&&<p className={styles.warning}>尚未確認規則。首次儲存會採用本頁其他項目的建議數值；不開啟自動發扣。</p>}
 <h2>完成獎勵</h2>{groups.filter(group=>!group.id.includes('overdue')&&group.id!=='level').map(section)}<CustomTaskRewards room={room!.id} tasks={(custom?.data??[]) as CustomTask[]}/>
 {groups.some(group=>group.id.includes('overdue'))&&<><h2>逾期扣點</h2><p className={styles.hint}>扣除金額填負數；放假、請假免扣，餘額最低為 0。</p>{groups.filter(group=>group.id.includes('overdue')).map(section)}<Link href="/workspace/rewards/health">查看扣點結算紀錄</Link></>}
 {groups.some(group=>group.id==='level')&&<details className={styles.details}><summary>等級設定</summary>{section(groups.find(group=>group.id==='level')!)}</details>}
 <details className={styles.details}><summary>發扣規則</summary><ul><li>新完成才計獎，重送不重複。取消已計獎項目會回沖；不追補原已完成紀錄。</li><li>啟用 XP 後，生活任務才累積 XP；其他項目只給金幣。</li><li>護照提早完成採週一額度，週一到週五金額不可遞增。</li><li>未交作業於繳交日結束後判定，每份只扣一次。護照僅前幾週未完成才每日扣。</li><li>扣點從開啟後起算，不補扣啟用前或停用期間。需雲端排程正常執行，開關不代表已結算。</li><li>結算後補登請假或修正舊紀錄，請由帳本調整，不自動退款。</li><li>金幣及 XP 回沖最低為 0，不保留負債。</li></ul></details>
 <details className={styles.details}><summary>規則版本紀錄</summary>{history.data?.length?<ul>{history.data.map(row=><li key={row.version}><details><summary>版本 {row.version} · {new Date(row.confirmed_at).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false})}</summary>{validRewardRules(row.rules)?<ul>{rewardRuleFields.map(field=><li key={field.id}>{field.label}：{row.rules[field.id]}</li>)}</ul>:<p>此版本格式無法顯示。</p>}</details></li>)}</ul>:<p>尚未儲存。</p>}</details>
 </main>;
}
