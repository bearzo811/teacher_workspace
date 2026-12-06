'use client';
import React,{useEffect,useState} from 'react';
import Link from 'next/link';
import {taipeiToday} from '../../../lib/calendar';
import {readDemoClassroom,type DemoClassroom} from '../../../lib/demo-classroom';
import styles from '../../workspace/settings/review.module.css';
export default function DemoHome(){const [room,setRoom]=useState<DemoClassroom|null>(null),[ready,setReady]=useState(false);useEffect(()=>{setRoom(readDemoClassroom());setReady(true);},[]);
 return <main className={styles.page}><h1>今日工作台</h1>{!ready?<p role="status">載入中…</p>:!room?<><p>尚未建立示範班級。</p><Link href="/demo/start">建立示範班級</Link></>:<><section className={styles.section}><div className={styles.title}><h2>聯絡簿</h2><Link className={styles.primary} href="/demo/contact-basic">寫聯絡簿</Link></div><p className={styles.secondary}>{room.contacts?.[taipeiToday()]||'今天還沒有聯絡事項。'}</p></section><section id="roster" className={styles.section}><h2>學生名冊</h2><p>{room.students.length} 位學生</p><details><summary>查看名單</summary><ol>{room.students.map((name,index)=><li key={index}>{name}</li>)}</ol></details></section></>}</main>;
}
