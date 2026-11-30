import React from 'react';
export type ContactHistoryAssignment={id:string;workbook_id:string;content:string;due_day:string;archived:boolean;blocks_break:boolean;blocks_shop:boolean};
export function ContactHistoryContent({notes,assignments,books}:{notes:string|null;assignments:ContactHistoryAssignment[];books:{id:string;subject:string;name:string;archived:boolean}[]}){
 const catalog=new Map(books.map(b=>[b.id,b]));
 return <><section><h2>聯絡事項</h2>{notes===null?<p>此日期沒有保存的聯絡事項紀錄。</p>:notes===''?<p>此日期已保存聯絡事項，內容為空白。</p>:<p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{notes}</p>}</section><section><h2>當天指派作業</h2><p>依聯絡簿日期查閱，繳交日期另列。已移除作業保留供查閱，不表示目前仍需繳交。</p>{!assignments.length?<p>此日期沒有保存的作業。</p>:<ul style={{paddingLeft:24}}>{assignments.map(a=>{const b=catalog.get(a.workbook_id);return <li key={a.id} style={{marginBottom:18,overflowWrap:'anywhere'}}><strong>{b?`${b.subject}／${b.name}`:'簿本資料需檢查'} {a.content}</strong>{a.archived&&<span>（作業已移除）</span>}{b?.archived&&<span>（簿本已停用）</span>}<br/>繳交日期：{a.due_day}<br/><small>目前保存規則：未完成{a.blocks_break?'影響':'不影響'}下課、{a.blocks_shop?'影響':'不影響'}商店</small></li>;})}</ul>}</section></>;
}
