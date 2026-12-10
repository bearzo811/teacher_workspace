'use client';
import React,{useState,type ReactNode} from 'react';
import styles from './shop/view.module.css';
/** Passive cards above, every selection and transaction also reachable in the low dock. */
export function DisplayCatalog({entries,empty='目前沒有物品。',directActions=false}:{entries:{id:string;label:string;content:ReactNode;action:ReactNode;details?:ReactNode}[];empty?:string;directActions?:boolean}){
 const [page,setPage]=useState(0),[chosen,setChosen]=useState<string|null>(null);
 const pages=Math.max(1,Math.ceil(entries.length/4)),safePage=Math.min(page,pages-1),visible=entries.slice(safePage*4,safePage*4+4),selected=visible.find(e=>e.id===chosen);
 function turn(next:number){setPage(next);setChosen(null);}
 return <><section className={styles.products} aria-label="物品清單">{!entries.length&&<p>{empty}</p>}{visible.map(e=><article key={e.id} className={styles.card} data-selected={selected?.id===e.id}>{e.content}</article>)}</section>
 <section className={styles.dock} aria-label="下方物品操作區"><div className={styles.choices}>{visible.map(e=>directActions?<div key={e.id} className={styles.directAction} role="group" aria-label={e.label}>{e.action}{e.details&&<details><summary>商品說明</summary><div>{e.details}</div></details>}</div>:<button type="button" key={e.id} aria-pressed={selected?.id===e.id} onClick={()=>setChosen(e.id)}>{e.label}</button>)}</div>
 {!directActions&&<div className={styles.selected}>{selected?<><div><strong>{selected.label}</strong>{selected.details&&<details><summary>物品說明</summary><div>{selected.details}</div></details>}</div>{selected.action}</>:<span>在下方選擇物品</span>}</div>}
 {pages>1&&<nav className={styles.pager} aria-label="物品分頁"><button disabled={safePage===0} onClick={()=>turn(safePage-1)}>上一頁</button><span>{safePage+1} / {pages}</span><button disabled={safePage===pages-1} onClick={()=>turn(safePage+1)}>下一頁</button></nav>}</section></>;
}
