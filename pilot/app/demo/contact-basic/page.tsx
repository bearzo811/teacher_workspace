'use client';
import React,{useEffect,useState} from 'react';
import Link from 'next/link';
import {BasicContactEditor} from '../../workspace/contact-book/basic-editor';
import {readDemoClassroom,saveDemoClassroom,type DemoClassroom} from '../../../lib/demo-classroom';
import {taipeiToday,validDate} from '../../../lib/calendar';
import {moduleEnabled} from '../../../lib/modules';
import styles from '../../workspace/contact-book/contact-book.module.css';
export default function DemoBasicContact(){
 const [room,setRoom]=useState<DemoClassroom|null>(null),[loaded,setLoaded]=useState(false),[day,setDay]=useState(''),[drafts,setDrafts]=useState<Record<string,string>>({});
 useEffect(()=>{setRoom(readDemoClassroom());setDay(taipeiToday());setLoaded(true);},[]);
 if(!loaded)return <p role="status">載入預覽中…</p>;
 if(!room||!moduleEnabled(room.modules,'contact'))return <main className={styles.page}><p>請先加入聯絡簿。</p><Link href="/demo/features">加入功能</Link></main>;
 function save(text:string){const current=readDemoClassroom();if(!current)return false;const contacts={...current.contacts,[day]:text};if(Object.keys(contacts).length>500||!saveDemoClassroom({...current,contacts}))return false;setRoom({...current,contacts});return true;}
 return <main className={styles.page}><header className={styles.heading}><h1>聯絡簿</h1></header><p>示範內容，只保留在目前分頁。</p><div className={styles.dateBar}><label>日期<input type="date" value={day} min="2000-01-01" max="2100-12-31" onChange={event=>{if(validDate(event.target.value))setDay(event.target.value);}}/></label></div><section className={styles.panel}><BasicContactEditor key={day} classId="demo" day={day} content={drafts[day]??room.contacts?.[day]??''} version={0} preview onPreviewSave={save} onDraftChange={text=>setDrafts(previous=>({...previous,[day]:text}))}/></section><p><Link href="/demo/features/setup?feature=homework">想記錄誰交了作業？加入作業檢核</Link></p></main>;
}
