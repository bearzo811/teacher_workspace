'use client';
import {useState} from 'react';
import Link from 'next/link';
import styles from '../../workspace/contact-book/contact-book.module.css';
import {AddPanel} from '../../workspace/contact-book/add-panel';
import shared from '../../workspace/workspace.module.css';
type Item={id:number;book:string;content:string;break:boolean;shop:boolean;removed:boolean};
const books=['國語／國語習作','數學／數學習作','其他／家長回條'];
const seed:Item[]=[{id:1,book:books[0],content:'第六課，12–15 頁',break:true,shop:true,removed:false},{id:2,book:books[1],content:'34–35 頁',break:true,shop:true,removed:false},{id:3,book:books[2],content:'戶外教育回條簽名',break:false,shop:true,removed:false}];
export function ContactPreview(){
 const [items,setItems]=useState(seed),[message,setMessage]=useState(''),[notes,setNotes]=useState('明天請帶剪刀與膠水。\n記得補充水壺。'),[failure,setFailure]=useState(false),[editing,setEditing]=useState<number|null>(null);
 const active=items.filter(i=>!i.removed),removed=items.filter(i=>i.removed);
 function save(form:FormData,id?:number){
  if(failure){setMessage('示範儲存失敗：內容保留，取消「模擬儲存失敗」後可再儲存。');return;}
  const item={id:id??Math.max(0,...items.map(i=>i.id))+1,book:String(form.get('book')),content:String(form.get('content')).trim(),break:form.has('break'),shop:form.has('shop'),removed:false};
  if(!item.content)return;
  setItems(old=>id?old.map(i=>i.id===id?item:i):[...old,item]);setEditing(null);setMessage('示範作業已儲存，只保留在這個預覽畫面。');
 }
 function fields(item?:Item){return <div className={styles.fields}><label>科目／簿本<br/><select name="book" defaultValue={item?.book??books[0]}>{books.map(b=><option key={b}>{b}</option>)}</select></label><label>頁數／課次<br/><input name="content" required maxLength={200} defaultValue={item?.content??''} placeholder="例如：12–15、第一單元"/></label><label><input name="break" type="checkbox" defaultChecked={item?.break??true}/>未完成影響下課</label><label><input name="shop" type="checkbox" defaultChecked={item?.shop??true}/>未完成影響商店</label><button>{item?'儲存修改':'加入作業'}</button></div>;}
 return <div className={shared.root}><div className={shared.preview}><p><strong>聯絡簿介面預覽</strong><span>全為虛構資料；不連接資料庫，重新整理即還原。</span></p><div><label><input type="checkbox" checked={failure} onChange={e=>setFailure(e.target.checked)}/> 模擬儲存失敗</label><Link href="/demo/workspace">看工作台預覽 ↗</Link></div></div><div className={shared.legacyContent}><main className={styles.page}>
  <header className={styles.heading}><h1>聯絡簿</h1><span>示範日期：2026-12-02</span></header>
  <div className={styles.dateBar}><strong>聯絡簿日期　2026-12-02</strong><span>此預覽固定日期，不會切換真實紀錄。</span></div>
  {message&&<p role={message.includes('失敗')?'alert':'status'} className={styles.success} style={message.includes('失敗')?{color:'var(--error)'}:undefined}>{message}</p>}
  <p className={styles.dayContext}><span>上學期</span><strong>這天新增的作業 → 2026-12-03 繳交</strong></p>
  <div className={styles.columns}><section className={styles.panel} aria-labelledby="preview-assignments"><h2 id="preview-assignments">作業項目 <span className={styles.count}>{active.length} 項</span></h2>
   {!active.length&&<p className={styles.empty}>這天尚未安排作業。</p>}
   {active.map((item,index)=><article key={item.id} className={styles.assignment}><div className={styles.assignmentLine}><span className={styles.number}>{index+1}</span><div><p className={styles.assignmentText}><strong>{item.book.split('／').at(-1)}</strong><span>{item.content}</span></p>{(!item.break||!item.shop)&&<p className={styles.exceptions}>{!item.break&&<span>不影響下課</span>}{!item.shop&&<span>不影響商店</span>}</p>}</div></div>
    <details className={styles.edit} open={editing===item.id} onToggle={e=>{if(e.currentTarget.open)setEditing(item.id);else if(editing===item.id)setEditing(null);}}><summary aria-label={`編輯 ${item.book} ${item.content}`}>編輯</summary><form onSubmit={e=>{e.preventDefault();save(new FormData(e.currentTarget),item.id);}}>{fields(item)}</form>
    <details className={styles.remove}><summary>移除這項作業</summary><form onSubmit={e=>{e.preventDefault();if(failure){setMessage('示範移除失敗，作業仍保留。');return;}setItems(old=>old.map(i=>i.id===item.id?{...i,removed:true}:i));setMessage('示範作業已移除，可在下方復原。');}}><label><input type="checkbox" required/> 確認移除，可復原</label> <button>移除作業</button></form></details></details>
   </article>)}
   <AddPanel initialOpen={!active.length}><form onSubmit={e=>{e.preventDefault();save(new FormData(e.currentTarget));if(!failure)e.currentTarget.reset();}}>{fields()}</form></AddPanel>
   {!!removed.length&&<details><summary>已移除作業（{removed.length}）</summary><ul>{removed.map(item=><li key={item.id}>{item.book} {item.content} <button type="button" onClick={()=>{if(failure){setMessage('示範復原失敗，作業仍保留在已移除清單。');return;}setItems(old=>old.map(i=>i.id===item.id?{...i,removed:false}:i));setMessage('示範作業已復原。');}}>復原作業</button></li>)}</ul></details>}
  </section><section className={styles.panel} aria-labelledby="preview-notes"><h2 id="preview-notes">叮嚀／備註</h2><p id="preview-notes-help">每行一項，另按「儲存叮嚀」。</p><form onSubmit={e=>{e.preventDefault();setMessage(failure?'示範儲存失敗：叮嚀仍保留，取消模擬失敗後可再儲存。':'示範叮嚀已儲存，只保留在這個預覽畫面。');}}><label htmlFor="preview-notes-input">叮嚀內容</label><textarea id="preview-notes-input" aria-describedby="preview-notes-help" maxLength={3000} rows={4} value={notes} onChange={e=>setNotes(e.target.value)}/><button>儲存叮嚀</button></form><details><summary>作業繳交與限制說明</summary><p>學生登記繳交後仍由老師檢核；下課與商店依每項作業的限制設定判斷。行事曆變更不會自動修改既有繳交日，需編輯作業重新計算。</p></details></section></div>
 </main></div></div>;
}
