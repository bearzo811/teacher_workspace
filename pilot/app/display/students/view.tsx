'use client';
import React,{useState} from 'react';
import {moduleEnabled} from '../../../lib/modules';
import {DisplayControlDock} from '../seat-dock';
import Link from 'next/link';
import {rewardLevel} from '../../../lib/rewards';
import styles from './view.module.css';
export type Points={enabled:boolean;show_coins?:boolean;show_levels?:boolean;enabled_modules?:string[];rules_confirmed:boolean;level_base_xp:number;shop_open:boolean;students:{id:string;seat:number;name:string;coin_net:number;xp_total:number}[]};
export function PointsView({data,canBackpack=false,backpackBase}:{data:Points;canBackpack?:boolean;backpackBase?:string}){
 const [page,setPage]=useState(0);
 const showCoins=data.show_coins!==false,showLevels=data.show_levels!==false;
 const rewards=data.enabled_modules?moduleEnabled(data.enabled_modules,'rewards'):true,levels=data.enabled_modules?moduleEnabled(data.enabled_modules,'levels'):true,backpack=data.enabled_modules?moduleEnabled(data.enabled_modules,'backpack'):true;
 const students=[...data.students].sort((a,b)=>a.seat-b.seat),pages=Math.max(1,Math.ceil(students.length/10)),current=Math.min(page,pages-1),visible=students.slice(current*10,(current+1)*10);
 return <main className={styles.page}>
 <h1>個人資訊</h1>
 {!data.enabled?<p>本班尚未使用金幣與背包功能。</p>:!students.length?<p>尚無學生。</p>:<section aria-label="學生點數卡片" className={styles.grid}>
 {visible.map(s=>{const progress=rewardLevel(s.xp_total,data.level_base_xp),contents=<><div className={styles.cardHeader}><div className={styles.identity}><p className={styles.seat}>{s.seat} 號</p><h2>{s.name}</h2></div>{levels&&showLevels&&<span className={styles.level}>Lv.{progress?.level??1}</span>}</div>
 <div className={styles.stats}>{levels&&showLevels&&<><div className={styles.xp}><span>XP</span><span>{progress?.currentXp??0} / {progress?.requiredXp??data.level_base_xp}</span></div><div className={styles.track} role="progressbar" aria-label={`${s.name}等級進度`} aria-valuenow={progress?.percent??0} aria-valuemin={0} aria-valuemax={100}><div style={{width:`${progress?.percent??0}%`}}/></div></>}{rewards&&showCoins&&<p className={styles.coins}>{Math.max(0,s.coin_net)} 金幣</p>}{(!rewards||!showCoins)&&backpack&&<p className={styles.backpack}>查看背包</p>}</div></>;
 return backpack&&canBackpack?<Link key={s.id} prefetch={false} className={styles.card} aria-label={`${s.seat} 號 ${s.name}，查看背包`} href={`${backpackBase??'/display/backpack'}${backpackBase?.includes('?')?'&':'?'}student=${s.id}`}>{contents}</Link>:<article className={styles.card} key={s.id}>{contents}</article>;})}
 </section>}
 {data.enabled&&pages>1&&<DisplayControlDock><div role="group" aria-label="個人資訊分頁" className={styles.pager}><button disabled={current===0} onClick={()=>setPage(current-1)}>上一頁</button><span aria-live="polite">{current*10+1}–{Math.min((current+1)*10,students.length)}／{students.length}人</span><button disabled={current===pages-1} onClick={()=>setPage(current+1)}>下一頁</button></div></DisplayControlDock>}
 </main>;
}
