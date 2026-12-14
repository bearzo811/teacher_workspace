import React from 'react';
import type {RewardGroupId} from '../../../../lib/reward-settings';
import styles from './settings.module.css';
const effects:Record<RewardGroupId,readonly [string,string][]>= {
 routine:[['適用','原有生活任務與返校日任務；自建項目在下方另設金幣。'],['生效','開啟後，只有今天新完成的任務計獎；補登過去或預填未來不發。']],
 homework:[['適用','老師確認「已完成」的作業；待確認、待訂正不發。'],['金額','依準時或補交給金幣，不給 XP；修改數值不追補已完成作業。']],
 passport:[['適用','原有護照的完成獎勵；自建定期檢核在下方另設金幣。'],['金額','提早完成採週一額度，當週依完成日給幣；超過該週不給完成獎勵，不給 XP。']],
 reading:[['適用','原有閱讀心得與讀報；各自設定金額，共用一個開關。'],['金額','每月完成給金幣，不給 XP；自建定期檢核在下方另設金幣。']],
 substitute:[['適用','自願代班，完成中午打掃後結算；自動補欠工作不發代班獎勵。'],['生效','新金額適用之後接下的代班；已接班仍用當時約定金額，不給 XP。']],
 'homework-overdue':[['判定','繳交日結束仍未交，每份只扣一次；已交待確認、待訂正不扣。'],['例外','放假、請假免扣；個人免做與延期依各自設定判定。']],
 'passport-overdue':[['判定','前幾週未完成的護照，每個上課日結算；當週不扣。'],['例外','放假、請假免扣，不扣 XP；自建定期檢核不套用此扣點。']],
 level:[['計算','例如基數 100：1 升 2 級需 100 XP，2 升 3 級再需 200 XP。'],['影響','儲存後，以現有累積 XP 重算等級，可能改變可購買商品；不增減 XP 或金幣。']],
};
export function RuleHelp({id}:{id:RewardGroupId}){return <details className={styles.help}><summary>影響範圍與生效方式</summary><dl>{effects[id].map(([title,text])=><div key={title}><dt>{title}</dt><dd>{text}</dd></div>)}</dl>{id.includes('overdue')&&<p className={styles.hint}>須開啟扣點並由雲端排程結算；不補扣啟用前或停用期間。結算後補登請假或修正舊紀錄，需由帳本調整。餘額最低為 0。</p>}</details>;}
export function RewardSettingsIntro(){return <p className={styles.hint}>先設金額，再開啟自動發扣。儲存數值不會開啟開關，也不會批次重算舊紀錄；等級設定另依現有 XP 計算。</p>;}
