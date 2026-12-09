'use client';
import React,{useEffect,useRef,useState} from 'react';
import {CommerceAction} from '../commerce-action';
import {commerceStorageKey,type CommerceIntent,type CommerceResult} from '../../../lib/commerce-request';
const student='c0000000-0000-4000-8000-000000000001',item='c0000000-0000-4000-8000-000000000002',reward='c0000000-0000-4000-8000-000000000003',key='pilot-commerce-flow-fixture:v1';
type Fixture={coins:number;stock:number;status:'none'|'available'|'requested'|'redeemed';version:number;purchases:string[];uses:string[];lost:boolean};
const fresh:Fixture={coins:10,stock:1,status:'none',version:0,purchases:[],uses:[],lost:false};
/** Interaction fixture only. PostgreSQL transaction correctness is tested separately in commerce-flow.test.ts. */
export function CommercePreview(){
 const [view,setView]=useState<Fixture|null>(null),[lose,setLose]=useState(true),[epoch,setEpoch]=useState(0);const database=useRef<Fixture>(fresh);
 useEffect(()=>{const value=sessionStorage.getItem(key);database.current=value?JSON.parse(value):{...fresh};setView(database.current);},[]);
 function commit(value:Fixture){database.current=value;sessionStorage.setItem(key,JSON.stringify(value));}
 async function perform(input:CommerceIntent):Promise<CommerceResult>{
 await new Promise(resolve=>setTimeout(resolve,300));const db=database.current;
 if(input.kind==='purchase'){
 if(db.purchases.includes(input.request)){setView(db);return {ok:true};}
 if(!db.stock)return {ok:false,message:'商品已售罄。'};
 const next={...db,coins:db.coins-3,stock:db.stock-1,status:'available' as const,version:1,purchases:[...db.purchases,input.request],lost:true};commit(next);
 if(lose&&!db.lost)return {ok:false,message:'結果尚未確認，請重試確認；這是虛構回應遺失。'};
 setView(next);return {ok:true};
 }
 if(db.uses.includes(input.request)){setView(db);return {ok:true};}
 if(input.version!==db.version||db.status!=='available')return {ok:false,refresh:true,message:'獎品已變更。'};
 const next={...db,status:'requested' as const,version:db.version+1,uses:[...db.uses,input.request]};commit(next);setView(next);return {ok:true};
 }
 function teacher(status:'available'|'redeemed'){const next={...database.current,status,version:database.current.version+1};commit(next);setView(next);}
 function reset(){sessionStorage.removeItem(key);sessionStorage.removeItem(commerceStorageKey('purchase',student,item));for(let v=1;v<=20;v++)sessionStorage.removeItem(commerceStorageKey('use',student,reward,v));database.current={...fresh};setView(database.current);setEpoch(e=>e+1);}
 if(!view)return <p>載入虛構交易…</p>;
 return <main style={{height:'100%',overflow:'auto',padding:24,boxSizing:'border-box',background:'#071020',color:'#eef5ff',fontSize:22,lineHeight:1.5}}>
 <h1>虛構購買與背包驗收</h1><p>只使用本分頁虛構資料，不讀寫雲端、不使用真實學生。</p>
 <label><input type="checkbox" checked={lose} onChange={e=>setLose(e.target.checked)}/>模擬第一次購買回應遺失</label><p>金幣：{view.coins} · 庫存：{view.stock} · 購買收據：{view.purchases.length}</p>
 <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:24}}>
 <section><h2>點歌一次 · 3 金幣</h2><CommerceAction key={`purchase:${epoch}`} details={{kind:'purchase',student,resource:item,offer:1,price:3}} disabled={!view.stock} snapshot={String(view.purchases.length)} perform={perform} label={view.stock?'購買 · 3 金幣':'售罄'} successLabel="購買成功，獎品已放入背包。"/></section>
 <section><h2>我的背包</h2><p>背包狀態：{view.status==='none'?'沒有獎品':view.status==='available'?'可使用':view.status==='requested'?'待老師核銷':'已使用（學生背包不顯示）'}</p>{view.status==='available'&&<CommerceAction key={`use:${epoch}:${view.version}`} details={{kind:'use',student,resource:reward,version:view.version}} snapshot={String(view.version)} perform={perform} label="申請使用" successLabel="已提出使用申請。"/>}{view.status==='requested'&&<><button onClick={()=>teacher('available')}>老師退回</button> <button onClick={()=>teacher('redeemed')}>老師核銷</button></>}</section>
 </div><p>使用申請紀錄：{view.uses.length}</p><button onClick={reset}>重設虛構資料</button>
 </main>;
}
