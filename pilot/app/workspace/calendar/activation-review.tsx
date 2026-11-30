import React from 'react';
export function ActivationReview({name}:{name:string}){
 return <aside style={{border:'1px solid #cbd5e1',borderRadius:8,padding:16,marginBottom:12}}><h3>啟用「{name}」前請確認</h3><ul>
 <li>啟用會切換目前學期；舊學期紀錄保留，不會複製或清空。</li>
 <li>名冊、金幣／XP、商品背包、白板配對與班級設定保留，不會因換學期重設。</li>
 <li>自動獎勵、扣點與商店開關不會因換學期自動關閉。請先檢查既有設定，確認新學期仍適用。</li>
 <li>新學期的放假／補課、護照範圍及值日表須另外檢查；舊學期的排程不會自動複製過來。</li>
 </ul><p>只是查閱舊紀錄時，不需要啟用舊學期。</p></aside>;
}
