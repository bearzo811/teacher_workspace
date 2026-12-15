'use client';
import React,{useEffect,useState} from 'react';
import Link from 'next/link';
import {BasicContactEditor} from '../../workspace/contact-book/basic-editor';
import {readDemoClassroom,saveDemoClassroom,type DemoClassroom} from '../../../lib/demo-classroom';
import {taipeiToday,validDate,schoolDay,nextSchoolDay} from '../../../lib/calendar';
import {contactAssignmentSetupUrl} from '../../../lib/feature-setup';
import {BookPicker} from '../../workspace/contact-book/book-picker';
import {ContactGuide} from '../../workspace/onboarding/contact-guide';
import {AddPanel} from '../../workspace/contact-book/add-panel';
import {moduleEnabled} from '../../../lib/modules';
import styles from '../../workspace/contact-book/contact-book.module.css';
import ui from '../../workspace/contact-book/visual.module.css';
export function DemoBasicContact({initialDay,add=false,tour=false}:{initialDay:string;tour?:boolean;add?:boolean}){
 const [room,setRoom]=useState<DemoClassroom|null>(null),[loaded,setLoaded]=useState(false),[day,setDay]=useState(''),[drafts,setDrafts]=useState<Record<string,string>>({}),[error,setError]=useState(''),[notice,setNotice]=useState('');
 useEffect(()=>{setRoom(readDemoClassroom());setDay(initialDay||taipeiToday());setLoaded(true);},[initialDay]);
 if(!loaded)return <p role="status">載入預覽中…</p>;
 if(!room||!moduleEnabled(room.modules,'contact'))return <main className={styles.page}><p>請先加入聯絡簿。</p><Link href="/demo/features">加入功能</Link></main>;
 const rawTerm=room.setup?.term,term=rawTerm?{id:'demo',name:rawTerm.name,start_date:rawTerm.start,end_date:rawTerm.end,active:true}:null,due=term?nextSchoolDay(day,term,[]):null,writable=term&&schoolDay(day,term,[])&&due,items=room.assignments?.[day]??[],books=room.setup?.workbooks??[];
 function persist(items:import('../../../lib/demo-contact-assignments').DemoContactAssignment[],workbooks=books){const current=readDemoClassroom();if(!current||!saveDemoClassroom({...current,setup:{...current.setup,workbooks},assignments:{...current.assignments,[day]:items}})){setError('無法保存，內容仍保留。');return false;}setRoom({...current,setup:{...current.setup,workbooks},assignments:{...current.assignments,[day]:items}});setError('');return true;}
 function addItem(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  const form=event.currentTarget,data=new FormData(form),content=String(data.get('content')??'').trim();
  const subject=String(data.get('subject')??'').trim(),name=String(data.get('name')??'').trim();
  const id=data.get('workbookId');
  const existing=books.find(row=>id==='new'?row.subject===subject&&row.name===name:row.subject+'／'+row.name===id);
  const selected=existing??{subject,name};
  if(!writable||!content||content.length>200||!selected.name||!selected.subject||items.length>=50||(!existing&&books.length>=100)){setError('請檢查簿本、內容與上課日。');return;}
  const book=selected.subject+'／'+selected.name;
  if(persist([...items,{id:crypto.randomUUID(),book,content,removed:false}],existing?books:[...books,selected])){
   form.reset();setNotice('作業已儲存（示範）。');
  }
 }
 function save(text:string){const current=readDemoClassroom();if(!current)return false;const contacts={...current.contacts,[day]:text};if(Object.keys(contacts).length>500||!saveDemoClassroom({...current,contacts}))return false;setRoom({...current,contacts});return true;}
 return <main className={ui.visual}>
  <header className={ui.heading}><h1>聯絡簿</h1><div className={ui.date}><label>聯絡簿日期<input type="date" value={day} min="2000-01-01" max="2100-12-31" onChange={event=>{if(validDate(event.target.value)){setDay(event.target.value);setNotice('');setError('');}}}/></label></div></header>
  {term&&<p className={ui.context}><span>{term.name}</span>{writable&&<strong>作業繳交日：{due}</strong>}</p>}
  <ContactGuide key={day} enabled={tour} count={items.filter(row=>!row.removed).length} notes={!!room.contacts?.[day]?.trim()} writable={!!term&&schoolDay(day,term,[])} canAdd={!!writable} today={day===taipeiToday()} preview>
  <div data-guide-columns="" className={ui.columns}>
   <section className={ui.panel} data-guide-work="" aria-labelledby="contact-work-title"><div data-guide-title="" className={ui.sectionHead}><h2 id="contact-work-title">作業項目<span className={ui.count}>{items.filter(row=>!row.removed).length} 項</span></h2></div>
    {items.filter(row=>!row.removed).map((item,index)=><article className={ui.item} key={item.id}><div className={ui.itemLine}><span className={ui.number}>{index+1}</span><div className={ui.itemText}><strong>{item.book}</strong><p><span>{item.content}</span></p></div></div><details className={ui.itemActions}><summary aria-label={`更多：${item.book} ${item.content}`}>更多</summary><button className={ui.secondary} type="button" onClick={()=>persist(items.map(row=>row.id===item.id?{...row,removed:true}:row))}>確認移除，可復原</button></details></article>)}
    {!term?<div className={ui.empty}><p className={ui.emptyTitle}>這天還沒有作業</p><p>請先設定學期。</p><Link className={ui.primary} href={contactAssignmentSetupUrl(day,true)}>＋ 新增作業</Link></div>:!writable?<div className={ui.empty}><p>這天不是上課日，或學期內沒有下一個上課日。</p><p>請選擇學期中的上課日。</p></div>:<>{!items.some(row=>!row.removed)&&<p className={ui.context}>這天還沒有作業，從下方加入第一項。</p>}<AddPanel key={day} className={ui.composer} initialOpen={tour||add||items.length===0}><form onSubmit={addItem}><div className={ui.fields}><BookPicker books={books.map(b=>({...b,id:b.subject+"／"+b.name}))}/><label>頁數／課次<input name="content" required maxLength={200} placeholder="例如：12–15、第一單元"/></label><button className={ui.primary}>加入作業</button></div></form></AddPanel></>}
    {items.some(row=>row.removed)&&<details className={ui.archive}><summary>已移除作業</summary>{items.filter(row=>row.removed).map(item=><p key={item.id}>{item.book} {item.content} <button className={ui.secondary} type="button" onClick={()=>persist(items.map(row=>row.id===item.id?{...row,removed:false}:row))}>復原</button></p>)}</details>}
    {error&&<p role="alert" className={ui.error}>{error}</p>}{notice&&<p role="status" className={ui.notice}>{notice}</p>}
   </section>
   <section className={ui.panel} data-guide-notes="" aria-labelledby="contact-note-title"><div className={ui.sectionHead}><h2 id="contact-note-title">叮嚀／備註</h2></div><BasicContactEditor key={day} classId="demo" day={day} content={drafts[day]??room.contacts?.[day]??''} version={0} preview visual onPreviewSave={save} onDraftChange={text=>setDrafts(previous=>({...previous,[day]:text}))}/></section>
  </div></ContactGuide>
 </main>;
}
