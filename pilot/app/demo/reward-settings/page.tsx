import {RewardSettingsIntro} from '../../workspace/rewards/rules/rule-help';
import {RuleSection} from '../../workspace/rewards/rules/section';
import {defaultRewardRules} from '../../../lib/reward-rules';
import {rewardGroups} from '../../../lib/reward-settings';
import styles from '../../workspace/rewards/rules/settings.module.css';
export default async function RewardSettingsDemo({searchParams}:{searchParams:Promise<{fail?:string}>}){
 const params=await searchParams;
 const section=(group:typeof rewardGroups[number])=><RuleSection key={group.id} id={group.id} classId="demo" version={2} rules={defaultRewardRules} enabled={group.id==='routine'} readingKinds={['newspaper','reflection']} preview simulateFailure={params.fail==='1'}/>;
 return <main className={styles.page}><p className={styles.hint}>虛構預覽，不儲存真實設定。</p><h1>獎勵設定</h1><RewardSettingsIntro/><h2>完成獎勵</h2>{rewardGroups.filter(g=>!g.id.includes('overdue')&&g.id!=='level').map(section)}<h2>逾期扣點</h2><p className={styles.hint}>扣除金額填負數；放假、請假免扣，餘額最低為 0。</p>{rewardGroups.filter(g=>g.id.includes('overdue')).map(section)}<details className={styles.details}><summary>等級設定</summary>{section(rewardGroups.find(g=>g.id==='level')!)}</details></main>;
}
