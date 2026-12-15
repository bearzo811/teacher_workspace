'use client';
import React,{useEffect,useState,Suspense} from 'react';
import {useSearchParams} from 'next/navigation';
import {WelcomeGuide} from '../../workspace/onboarding/welcome';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {taipeiToday} from '../../../lib/calendar';
import {readDemoClassroom,type DemoClassroom} from '../../../lib/demo-classroom';
import styles from '../../workspace/settings/review.module.css';
function Home(){const router=useRouter(),params=useSearchParams();const [room,setRoom]=useState<DemoClassroom|null>(null),[ready,setReady]=useState(false);useEffect(()=>{if(window.location.hash==='#roster'){router.replace('/demo/settings#roster');return;}setRoom(readDemoClassroom());setReady(true);},[router]);
 return <main className={styles.page}><h1>今日工作台</h1>{!ready?<p role="status">載入中…</p>:!room?<><p>尚未建立示範班級。</p><Link href="/demo/start">建立示範班級</Link></>:<><WelcomeGuide classId={`initial-classroom:${room.name}`} preview initialOpen={params.get('welcome')==='1'||params.get('guide')==='1'}/>{params.get('welcome')!=='1'&&<section className={styles.section}><div className={styles.title}><h2>聯絡簿</h2><Link className={styles.primary} href="/demo/contact-basic">寫聯絡簿</Link></div><p className={styles.secondary}>{room.contacts?.[taipeiToday()]||'今天還沒有聯絡事項。'}</p></section>}</>}</main>;
}

export default function DemoHome(){return <Suspense fallback={<p role="status">載入工作台…</p>}><Home/></Suspense>;}
