import {ContactGuide} from '../onboarding/contact-guide';
import {ContactCollections} from './collections';
import {BookPicker} from './book-picker';
import {BasicContact} from './basic';
import {AutoQueryForm} from '../auto-query-form';
import Link from "next/link";
import {redirect} from "next/navigation";
import {workspaceContext} from "../../../lib/workspace-context";
import {AddPanel} from "./add-panel";
import {moduleEnabled} from "../../../lib/modules";
import {validDate,taipeiToday,schoolDay,nextSchoolDay,type Term,type DayOverride} from "../../../lib/calendar";
import {Submit} from "../submit";
import {ContactForm} from "./form";
import LegacyContactBook from './legacy';
import styles from './contact-book.module.css';
import ui from './visual.module.css';
export const dynamic="force-dynamic";
type Book={id:string;subject:string;name:string;archived:boolean};
type Assignment={id:string;workbook_id:string;content:string;due_day:string;blocks_break:boolean;blocks_shop:boolean;archived:boolean};
const input={padding:8,maxWidth:"100%"};
function Fields({books,item,tracking=true}:{books:Book[];item?:Assignment;tracking?:boolean}) {
 return <div className={`${styles.fields} ${ui.liveFields}`}>
  {!item&&process.env.PILOT_WORKBOOKS_ENABLED==="true"?<BookPicker books={books.filter(b=>!b.archived)}/>:<label>科目／簿本<br/><select name="workbookId" defaultValue={item?.workbook_id??""} required style={input}><option value="" disabled>請選簿本</option>{books.filter(book=>!book.archived||book.id===item?.workbook_id).map(book=><option key={book.id} value={book.id}>{book.subject}／{book.name}{book.archived?"（已停用）":""}</option>)}</select></label>}
  <label>頁數／課次<br/><input name="content" defaultValue={item?.content} required maxLength={200} placeholder="例如：12-15、第一單元" style={input}/></label>
  {tracking?<><label><input type="checkbox" name="break" value="yes" defaultChecked={item?.blocks_break??true}/> 未完成影響下課</label>
  <label><input type="checkbox" name="shop" value="yes" defaultChecked={item?.blocks_shop??true}/> 未完成影響商店</label></>:<><input type="hidden" name="break" value="yes"/><input type="hidden" name="shop" value="yes"/></>}
  <Submit className={ui.primary}>{item?"儲存修改":"加入作業"}</Submit>
 </div>;
}
export default async function ContactBook({searchParams}:{searchParams:Promise<{day?:string;error?:string;notice?:string;add?:string;tour?:string}>}) {
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=="true")return LegacyContactBook({searchParams});
 if(process.env.PILOT_CONTACT_BOOK_ENABLED!=="true") redirect("/workspace");
 const params=await searchParams;
 const day=params.day&&validDate(params.day)?params.day:taipeiToday();
 const {client,classroom,classError}=await workspaceContext();
 const progressive=process.env.PILOT_PROGRESSIVE_MODULES_ENABLED==='true',checksEnabled=classroom&&moduleEnabled(classroom.enabled_modules,"homework"),enabled=classroom&&(checksEnabled||progressive&&moduleEnabled(classroom.enabled_modules,"contact"));
 if(process.env.PILOT_PROGRESSIVE_MODULES_ENABLED==='true'&&classroom&&!enabled)return <BasicContact day={day}/>;
 const terms=enabled?await client.from("pilot_terms").select("*").eq("class_id",classroom.id).eq("active",true):null;
 const term=terms?.data?.[0] as Term|undefined;
 if(process.env.PILOT_PROGRESSIVE_MODULES_ENABLED==='true'&&classroom&&!term&&!terms?.error)return <BasicContact day={day}/>;
 const [overrides,bookResult,notes,assignments]=enabled&&term?await Promise.all([
  client.from("pilot_day_overrides").select("day,is_school_day,note").eq("term_id",term.id),
  client.from("pilot_workbooks").select("id,subject,name,archived").eq("class_id",classroom.id).order("subject").order("name"),
  client.from("pilot_contact_days").select("notes").eq("class_id",classroom.id).eq("term_id",term.id).eq("day",day).maybeSingle(),
  client.from("pilot_assignments").select("id,workbook_id,content,due_day,blocks_break,blocks_shop,archived").eq("class_id",classroom.id).eq("term_id",term.id).eq("contact_day",day).order("id"),
 ]):[null,null,null,null];
 const unavailable=classError||terms?.error||overrides?.error||bookResult?.error||notes?.error||assignments?.error;
 const books=(bookResult?.data??[]) as Book[];
 const items=(assignments?.data??[]) as Assignment[];
 const active=items.filter(item=>!item.archived),archived=items.filter(item=>item.archived);
 const writable=term&&schoolDay(day,term,(overrides?.data??[]) as DayOverride[]);
 const due=term?nextSchoolDay(day,term,(overrides?.data??[]) as DayOverride[]):null;
 const scope=(item?:Assignment)=><><input type="hidden" name="classId" value={classroom?.id??""}/><input type="hidden" name="termId" value={term?.id??""}/><input type="hidden" name="day" value={day}/>{item&&<input type="hidden" name="assignmentId" value={item.id}/>}</>;
 const title=(item:Assignment)=>{const book=books.find(book=>book.id===item.workbook_id);return `${book?.subject??""}／${book?.name??"簿本"} ${item.content}`;};
 return <main className={`${styles.page} ${ui.visual}`}>
  <header className={`${styles.heading} ${ui.heading}`}><h1>聯絡簿</h1><Link href="/workspace/history/contact-book">歷史學期紀錄 ↗</Link></header>
  <AutoQueryForm className={`${styles.dateBar} ${ui.liveDate}`}><label>聯絡簿日期 <input key={day} type="date" name="day" defaultValue={day} min="2000-01-01" max="2100-12-31" required style={input}/></label>{checksEnabled&&process.env.PILOT_HOMEWORK_CHECKS_ENABLED==='true'&&<Link href={`/workspace/homework?day=${due??day}`}>查看繳交狀況 ↗</Link>}</AutoQueryForm>
  {params.notice==="saved"&&<p className={styles.success} role="status">已儲存，可繼續編寫這一天的聯絡簿。</p>}
  {params.error&&<p role="alert">無法儲存。請確認模組已開啟、日期是啟用學期的上課日、簿本可用且內容未超過限制。學期最後一天沒有後續上課日時，不能新增作業。每日最多保留 50 項（含移除）。</p>}
  {unavailable?<p role="alert">資料暫時無法載入，請重新整理；目前不顯示編輯表單，避免誤存。</p>:!enabled?<p>請先在工作台開啟「聯絡簿與作業」。關閉模組不會刪除資料。</p>:!term?<p>請先到<Link href="/workspace/calendar">學期與行事曆</Link>建立並啟用學期。</p>:<>
   <p className={styles.dayContext}><span>{term.name}</span><strong>這天新增的作業 → {due??"學期內沒有下一個上課日"}{due&&" 繳交"}</strong></p>
   {!writable&&<p role="status">此日期不是啟用學期的上課日，暫不開放新增或修改。請確認行事曆。</p>}
   <ContactGuide key={day} enabled={params.tour==='1'} count={active.length} notes={!!notes?.data?.notes?.trim()} writable={!!writable} canAdd={!!due&&(process.env.PILOT_WORKBOOKS_ENABLED==='true'||books.some(book=>!book.archived))} today={day===taipeiToday()} display={process.env.PILOT_DISPLAY_PAIRING_ENABLED==='true'&&process.env.PILOT_WORKSPACE_SHORTCUTS_ENABLED==='true'}>
   {process.env.PILOT_PROGRESSIVE_MODULES_ENABLED==='true'&&<BasicContact day={day} compact/>}
   <div data-guide-columns="" key={`${classroom.id}:${term.id}:${day}`} className={`${styles.columns} ${ui.columns}`}><section className={`${styles.panel} ${ui.panel} ${ui.livePanel}`} data-guide-work="" aria-labelledby="contact-assignments"><h2 id="contact-assignments">作業項目 <span className={styles.count}>{active.length} 項</span></h2>
   {!active.length&&<p className={styles.empty}>這天尚未安排作業。</p>}
   {active.map((item,index)=><article key={item.id} className={styles.assignment}>
    <div className={styles.assignmentLine}><span className={styles.number}>{index+1}</span><div><p className={styles.assignmentText}><strong>{books.find(book=>book.id===item.workbook_id)?.name??"簿本"}</strong><span>{item.content}</span></p>
    {(!item.blocks_break||!item.blocks_shop||item.due_day!==due)&&<p className={styles.exceptions}>{item.due_day!==due&&<span>繳交：{item.due_day}</span>}{!item.blocks_break&&<span>不影響下課</span>}{!item.blocks_shop&&<span>不影響商店</span>}</p>}</div></div>
    <details className={styles.edit}><summary aria-label={`${writable&&due?"編輯":"更多"} ${title(item)}`}>{writable&&due?"編輯":"更多"}</summary>
    {writable&&due&&<ContactForm operation="assignment">{scope(item)}<Fields books={books} item={item} tracking={!!checksEnabled}/></ContactForm>}
    <details className={styles.remove}><summary>移除這項作業</summary><ContactForm operation="archive">{scope(item)}<label><input type="checkbox" name="confirm" value="yes" required/> 確認移除，可復原</label> <Submit>移除作業</Submit></ContactForm></details>
    </details>
   </article>)}
   {writable&&due&&(process.env.PILOT_WORKBOOKS_ENABLED==="true"||books.some(book=>!book.archived)?<AddPanel className={ui.composer} initialOpen={params.tour==='1'||!active.length||params.add==='1'}><ContactForm operation="assignment" resetAfterSave>{scope()}<Fields books={books} tracking={!!checksEnabled}/></ContactForm></AddPanel>:<p><Link href='/workspace/workbooks'>＋ 新增作業：先設定簿本</Link></p>)}
   <ContactCollections room={classroom.id} day={day} due={due} enabled={classroom.enabled_modules.includes('collections')}/>
   {!!archived.length&&<details><summary>已移除作業（{archived.length}）</summary><ul>{archived.map(item=><li key={item.id}>{title(item)}<ContactForm operation="restore">{scope(item)}<input type="hidden" name="confirm" value="yes"/><Submit>復原作業</Submit></ContactForm></li>)}</ul></details>}
   </section><section className={`${styles.panel} ${ui.panel} ${ui.livePanel}`} data-guide-notes="" aria-labelledby="contact-notes"><h2 id="contact-notes">叮嚀／備註</h2><p id="notes-help">每行一項，另按「儲存叮嚀」。</p>
   {writable?<ContactForm className={ui.notesForm} operation="notes">{scope()}<label htmlFor="contact-notes-input">叮嚀內容</label><textarea id="contact-notes-input" name="notes" defaultValue={notes?.data?.notes??""} maxLength={3000} rows={4} aria-describedby="notes-help"/><Submit className={ui.primary}>儲存叮嚀</Submit></ContactForm>:<p style={{whiteSpace:"pre-wrap"}}>{notes?.data?.notes||"尚無叮嚀。"}</p>}
   </section></div></ContactGuide>
  </>}
 </main>;
}
