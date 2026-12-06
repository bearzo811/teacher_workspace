'use client';
import React,{useEffect,useState} from 'react';
import Link from 'next/link';
import {demoSetupFacts} from '../../../lib/demo-setup';
import {featureSetupUrl,featurePreviewUrl} from '../../../lib/feature-setup';
import {readDemoClassroom,type DemoClassroom} from '../../../lib/demo-classroom';
import {featureCatalog,featureState} from '../../../lib/module-catalog';
import styles from '../../workspace/settings/review.module.css';
export default function DemoHome(){const [room,setRoom]=useState<DemoClassroom|null>(null),[ready,setReady]=useState(false);useEffect(()=>{setRoom(readDemoClassroom());setReady(true);},[]);
 return <main className={styles.page}><p className={styles.secondary}>虛構預覽，資料只暫存在目前分頁。</p><h1>工作台首頁</h1>{!ready?<p role="status">載入中…</p>:!room?<><p>尚未建立示範班級。</p><Link href="/demo/start">建立示範班級</Link></>:<><section className={styles.section}><h2>{room.name}</h2><p>{room.students.length} 位學生</p><details><summary>學生名冊</summary><ol>{room.students.map((name,index)=><li key={index}>{name}</li>)}</ol></details></section><section className={styles.section}><div className={styles.title}><h2>我的功能</h2><Link className={styles.primary} href="/demo/features">＋加入功能</Link></div>{featureCatalog.filter(row=>room.modules.includes(row.id)).map(row=><p key={row.id}><Link href={featureState(row.id,room.modules,demoSetupFacts(room))==='ready'?featurePreviewUrl(row.href):featureSetupUrl(row.id,true)}>{row.name}</Link></p>)}</section></>}</main>;
}
