import {WorkspaceIcon} from '../workspace-icon';
import {AutoQueryForm} from '../auto-query-form';
import React from 'react';
import Link from 'next/link';
import type {WorkspaceSummary} from '../../../lib/workspace-summary';
import {todayStyles as styles} from '../appearance';
export function DaySummary({data}:{data:WorkspaceSummary}){
 return <aside className={styles.daySummary} aria-label="班級日常摘要">
  <div className={styles.summaryHeading}><h2>班級日常</h2><span>{data.day}</span></div>
  <section><AutoQueryForm key={data.day} className={styles.summaryDate}><label>日常摘要日期<input type="date" name="day" defaultValue={data.day} min="2000-01-01" max="2100-12-31" required/></label></AutoQueryForm><p>{data.termName??'尚無啟用學期'}{data.week?` · 第 ${data.week} 週`:''}</p>{data.settingsNeeded&&<p><Link href="/workspace/settings">檢查名冊與班級設定</Link></p>}</section>
  {data.attendanceEnabled&&<section><div className={styles.summaryTitle}><h3>出缺席</h3><Link href={`/workspace/attendance?day=${data.day}`}>登記</Link></div>{data.attendance?<><p className={styles.attendance}><strong>{data.attendance.present}</strong>出席<span>／{data.attendance.total} 人</span></p><p>{data.attendance.absent?`${data.attendance.absent} 人請假`:'目前沒有請假學生。'}</p></>:<p role="alert">出缺席未能載入，暫不顯示統計。</p>}</section>}
  {(data.routinesEnabled||data.homeworkEnabled)&&<section><h3>今日進度</h3><p className={styles.summaryHint}>生活任務按出席者計；作業不因請假自動免交。</p>{data.progress.map(item=><div key={item.label} className={styles.progressItem}><div><span>{item.label}</span>{item.available&&!item.note&&<strong>{item.completed} / {item.total}</strong>}</div>{item.note?<p>{item.note}</p>:item.available&&item.total>0?<meter min={0} max={item.total} value={item.completed} aria-label={`${item.label} ${item.completed}／${item.total}`}/>:<p>尚無需要統計的學生。</p>}</div>)}{data.routinesEnabled&&<Link href={data.routineHref}>管理生活任務 <WorkspaceIcon name="external"/></Link>}{data.homeworkEnabled&&<Link href={`/workspace/homework?day=${data.day}`}>檢查應繳作業 <WorkspaceIcon name="external"/></Link>}<Link href={`/workspace/today/details?day=${data.day}`}>查看完整日常進度 <WorkspaceIcon name="external"/></Link></section>}
  {data.calendarEnabled&&<section><div className={styles.summaryTitle}><h3>這一天的活動</h3><Link href={`/workspace/calendar?month=${data.day.slice(0,7)}`}>月曆</Link></div>{data.eventsError?<p role="alert">活動暫時無法讀取。</p>:data.events.length?<>{data.events.map(e=><p key={e.id}>{e.title}</p>)}{data.eventsTotal>data.events.length&&<p>另有 {data.eventsTotal-data.events.length} 項，請到月曆查看。</p>}</>:<p>沒有已建立的活動。</p>}</section>}
  {data.shop!==null&&<section><div className={styles.summaryTitle}><h3>班級商店</h3><Link href="/workspace/shop">管理</Link></div><p>{data.shopError?'商店狀態暫時無法確認':data.shop?'目前開放':'目前關閉'}（目前狀態）</p></section>}
 </aside>;
}
