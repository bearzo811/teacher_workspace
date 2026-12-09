import React from 'react';
import styles from './view.module.css';
import {displayText} from '../../../lib/display-settings';
import Link from 'next/link';
import {randomUUID} from 'node:crypto';
import {Submit} from '../../workspace/submit';
import {buyDisplayReward} from './actions';
export type ShopSnapshot={class_name:string;enabled:boolean;students:{id:string;seat:number;name:string}[];products:{id:string;name:string;icon:string;description:string;price:number;min_level:number;stock:number;offer_version:number}[];eligibility:null|{shop_open:boolean;learning_clear:boolean;rules_confirmed:boolean;coins:number;level:number|null;homework:number;passports:number;reading:number}};
export function ShopView({data,student,params={},preview=false}:{data:ShopSnapshot;student:string|null;params?:{notice?:string;error?:string};preview?:boolean}){
 const selected=data.students.find(s=>s.id===student),state=data.eligibility;
 return <main className={styles.page}>
 <header className={styles.header}><h1>班級商店</h1>{params.notice==='purchased'&&<p className={styles.message} role="status" style={{color:'#6ee7b7'}}>購買成功，獎品已放入背包。</p>}{params.error&&<p className={styles.message} role="alert" style={{color:'#fda4af'}}>未完成購買。請確認金幣、等級、待完成項目或商品價格／庫存，再試一次。</p>}
 {!data.enabled?<p className={styles.message}>本班尚未開啟商店模組。</p>:selected&&state?<><p className={styles.identity}>{selected.seat} 號 {selected.name} · Lv.{state.level??'—'} · {state.coins} 金幣</p><p className={styles.message}>{!state.shop_open?'商店尚未開放':!state.learning_clear?`尚待完成：作業 ${state.homework}、護照 ${state.passports}、閱讀／讀報 ${state.reading}`:'點擊購買會立即扣金幣，獎品保存在背包。'}</p></>:<p className={styles.message}>在下方點自己的座號。</p>}

 </header>
 <section aria-label="商品清單" tabIndex={0} className={styles.products}>{data.products.map(item=>{const disabled=!selected||!state||!state.shop_open||!state.learning_clear||!state.rules_confirmed||state.level===null||state.level<item.min_level||state.coins<item.price||item.stock===0;return <article key={item.id} className={styles.card}><h2>{item.icon} {item.name}</h2><div className={styles.facts}><span className={styles.price}>Lv.{item.min_level} · {item.price} 金幣</span><span>{item.stock===-1?'無限供應':item.stock===0?'售罄':`剩餘 ${item.stock} 份`}</span></div><p className={styles.description}>{item.description}</p><div className={styles.purchase}>{disabled?<button className={styles.buy} disabled style={{fontSize:'inherit'}}>{!selected?'先選座號':item.stock===0?'售罄':'目前無法購買'}</button>:<form action={buyDisplayReward}><input type="hidden" name="student" value={student!}/><input type="hidden" name="item" value={item.id}/><input type="hidden" name="request" value={randomUUID()}/><input type="hidden" name="offer" value={item.offer_version}/><input type="hidden" name="price" value={item.price}/><Submit className={styles.buy} disabled={preview} pendingLabel="購買中…" fontSize="inherit">{`購買 · ${item.price} 金幣`}</Submit></form>}</div></article>;})}</section>
 <footer className={styles.footer}>
 {process.env.PILOT_DISPLAY_OVERVIEWS_ENABLED==='true'&&<Link href="/display/students" style={{flexShrink:0,minHeight:48,display:'inline-flex',alignItems:'center',padding:'0 16px',border:'1px solid #475569',borderRadius:8,color:'#eef5ff',textDecoration:'none',background:'#1e293b'}}>← 學生資訊</Link>}
 {data.enabled&&<nav aria-label="選自己的座號" style={{flex:1,minWidth:0,display:'flex',gap:8,overflowX:'auto',overscrollBehavior:'contain'}}>{data.students.map(s=><Link key={s.id} prefetch={false} href={s.id===student?'/display/shop':`/display/shop?student=${s.id}`} aria-label={`${s.seat} 號 ${s.name}${s.id===student?'，再按取消':''}`} aria-current={s.id===student?'true':undefined} style={{minWidth:48,minHeight:52,padding:'0 10px',boxSizing:'border-box',display:'inline-flex',alignItems:'center',justifyContent:'center',flexShrink:0,border:'1px solid #64748b',borderRadius:8,background:s.id===student?'#fbbf24':'#1e293b',color:s.id===student?'#111827':'#eef5ff',fontSize:displayText(24),fontWeight:600,textDecoration:'none'}}>{s.seat}</Link>)}</nav>}
 {selected&&process.env.PILOT_DISPLAY_BACKPACK_ENABLED==='true'&&<Link href={`/display/backpack?student=${student}`} style={{minHeight:48,display:'inline-flex',alignItems:'center',padding:'0 16px',flexShrink:0,border:'1px solid #7dd3fc',borderRadius:8,color:'#eef5ff',textDecoration:'none',background:'#1e3a5f'}}>我的背包</Link>}
 </footer>
 </main>;
}
