import {DisplayCatalog} from '../catalog';
import React from 'react';
import styles from './view.module.css';
import Link from 'next/link';
import {randomUUID} from 'node:crypto';
import {CommerceAction} from '../commerce-action';
import {purchaseDisplayReward} from './actions';
export type ShopSnapshot={class_name:string;enabled:boolean;students:{id:string;seat:number;name:string}[];products:{id:string;name:string;icon:string;description:string;price:number;min_level:number;stock:number;offer_version:number}[];eligibility:null|{shop_open:boolean;learning_clear:boolean;rules_confirmed:boolean;coins:number;level:number|null;homework:number;passports:number;reading:number}};
export function ShopView({data,student,params={},preview=false}:{data:ShopSnapshot;student:string|null;params?:{notice?:string;error?:string};preview?:boolean}){
 const selected=data.students.find(s=>s.id===student),state=data.eligibility;
 return <main className={styles.page}>
 <header className={styles.header}><h1>班級商店</h1>{params.notice==='purchased'&&<p className={styles.message} role="status" style={{color:'#6ee7b7'}}>購買成功，獎品已放入背包。</p>}{params.error&&<p className={styles.message} role="alert" style={{color:'#fda4af'}}>未完成購買。請確認金幣、等級、待完成項目或商品價格／庫存，再試一次。</p>}
 {!data.enabled?<p className={styles.message}>本班尚未開啟商店模組。</p>:selected&&state?<><p className={styles.identity}>{selected.seat} 號 {selected.name} · Lv.{state.level??'—'} · {state.coins} 金幣</p><p className={styles.message}>{!state.shop_open?'商店尚未開放':!state.learning_clear?`尚待完成：作業 ${state.homework}、護照 ${state.passports}、閱讀／讀報 ${state.reading}`:!state.rules_confirmed?'請老師完成獎勵設定':state.level===null?'等級暫時無法讀取':''}</p></>:<p className={styles.message}>請從個人資訊進入自己的商店。</p>}

 </header>
 <DisplayCatalog key={student} empty="目前沒有符合你等級的商品。" entries={data.products.filter(item=>state?.level!=null&&item.min_level<=state.level).map(item=>{const disabled=!selected||!state||!state.shop_open||!state.learning_clear||!state.rules_confirmed||state.level===null||state.coins<item.price||item.stock===0;return {id:item.id,label:item.name,details:item.description,content:<><h2>{item.icon} {item.name}</h2><div className={styles.facts}><span className={styles.price}>{item.price} 金幣</span><span>{item.stock===-1?'':item.stock===0?'售罄':`剩餘 ${item.stock} 份`}</span></div><p className={styles.description}>{item.description}</p></>,action:selected?<CommerceAction key={`${student}:${item.id}`} details={{kind:'purchase',student:student!,resource:item.id,offer:item.offer_version,price:item.price}} snapshot={randomUUID()} perform={purchaseDisplayReward} preview={preview} disabled={disabled} className={styles.buy} label={item.stock===0?'售罄':state&&state.coins<item.price?'金幣不足':disabled?'目前無法購買':`購買 · ${item.price} 金幣`} successLabel="購買成功，獎品已放入背包。"/>:null};})}/>

 <footer className={styles.footer}>
 {process.env.PILOT_DISPLAY_OVERVIEWS_ENABLED==='true'&&<Link href="/display/students" style={{flexShrink:0,minHeight:48,display:'inline-flex',alignItems:'center',padding:'0 16px',border:'1px solid #475569',borderRadius:8,color:'#eef5ff',textDecoration:'none',background:'#1e293b'}}>← 個人資訊</Link>}

 {selected&&process.env.PILOT_DISPLAY_BACKPACK_ENABLED==='true'&&<Link href={`/display/backpack?student=${student}`} style={{minHeight:48,display:'inline-flex',alignItems:'center',padding:'0 16px',flexShrink:0,border:'1px solid #7dd3fc',borderRadius:8,color:'#eef5ff',textDecoration:'none',background:'#1e3a5f'}}>我的背包</Link>}
 </footer>
 </main>;
}
