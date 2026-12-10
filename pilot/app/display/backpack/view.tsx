import React from 'react';
import styles from '../shop/view.module.css';
import Link from 'next/link';
import {randomUUID} from 'node:crypto';
import {rewardStates,type RewardState} from '../../../lib/backpack';
import {CommerceAction} from '../commerce-action';
import {DisplayCatalog} from '../catalog';
import {requestDisplayRewardUse} from './actions';
export type Backpack={enabled:boolean;students:{id:string;seat:number;name:string}[];total:number;rewards:{id:string;item_name:string;item_icon:string;description:string;status:RewardState;version:number}[]};
export function BackpackView({data,student,page=1,params={},preview=false,canShop=false}:{data:Backpack;student:string|null;page?:number;params?:{notice?:string;error?:string;reward?:string};preview?:boolean;canShop?:boolean}){
 const selected=data.students.find(s=>s.id===student);
 return <main className={styles.page}><header className={styles.header}><h1>我的背包</h1>{params.notice==='shop-unavailable'&&<p className={styles.message} role="status">商店暫時未開放。</p>}{params.notice==='requested'&&data.rewards.some(r=>r.id===params.reward&&r.status==='requested')&&<p className={styles.message} role="status" style={{color:'#6ee7b7'}}>已提出使用申請，請等老師確認。</p>}{params.error&&<p className={styles.message} role="alert" style={{color:'#fda4af'}}>未能提出申請。請重新整理，確認這份獎品仍可使用。</p>}
 {!data.enabled?<p className={styles.message}>本班尚未開啟背包模組。</p>:!selected?<div>{data.students.map(s=><Link key={s.id} href={`/display/backpack?student=${s.id}`} style={{display:'inline-block',padding:16,color:'#a5d8ff'}}>{s.seat} {s.name}</Link>)}</div>:null}

 {selected&&<p className={styles.identity}>{selected.name} · {data.total} 份可用或待核銷獎品</p>}</header>
 <DisplayCatalog directActions key={`${student}:${page}`} entries={data.rewards.filter(r=>r.status==='available'||r.status==='requested').map(r=>({id:r.id,label:r.item_name,content:<><h2>{r.item_icon} {r.item_name}</h2><strong style={{color:r.status==='requested'?'#fde68a':'#a7f3d0'}}>{rewardStates[r.status]}</strong><div className={styles.rewardDescription}><strong>物品說明</strong><p>{r.description||'沒有補充說明。'}</p></div></>,action:r.status==='available'?<CommerceAction key={`${student}:${r.id}:${r.version}`} details={{kind:'use',student:student!,resource:r.id,version:r.version}} snapshot={randomUUID()} preview={preview} perform={requestDisplayRewardUse} label="申請使用" successLabel="已提出使用申請，請等老師確認。"/>:<span>請等老師確認</span>}))}/>

 <footer style={{flexShrink:0,display:'flex',alignItems:'center',gap:20,justifyContent:'space-between',flexWrap:'wrap'}}>
 {process.env.PILOT_DISPLAY_OVERVIEWS_ENABLED==='true'&&<Link href="/display/students" style={{display:'inline-flex',alignItems:'center',justifyContent:'center',minHeight:52,padding:'0 20px',border:'1px solid #7dd3fc',borderRadius:8,background:'#1e3a5f',color:'#eef5ff',fontWeight:600,textDecoration:'none'}}>← 返回個人資訊</Link>}
 {selected&&canShop&&process.env.PILOT_DISPLAY_SHOP_ENABLED==='true'&&<Link href={`/display/shop?student=${student}`} style={{color:'#eef5ff',background:'#155a80',padding:'12px 24px',borderRadius:8,textDecoration:'none',minHeight:56,boxSizing:'border-box'}}>我的商店</Link>}
 {selected&&data.total>50&&<nav aria-label="更多獎品" style={{display:'flex',alignItems:'center',gap:16}}>{page>1&&<Link style={{color:'#a5d8ff',padding:12}} href={`/display/backpack?student=${student}&page=${page-1}`}>上一批</Link>} 第 {page} 批 {page*50<data.total&&page<20&&<Link style={{color:'#a5d8ff',padding:12}} href={`/display/backpack?student=${student}&page=${page+1}`}>下一批</Link>}</nav>}
 </footer>
 </main>;
}
