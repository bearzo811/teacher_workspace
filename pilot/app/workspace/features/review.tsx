'use client';
import {GuideMenu} from '../onboarding/navigation';
import React,{useEffect,useState} from 'react';
import Link from 'next/link';
import {featureSetupUrl,featurePreviewUrl} from '../../../lib/feature-setup';
import {readDemoClassroom,saveDemoClassroom} from '../../../lib/demo-classroom';
import {useRouter} from 'next/navigation';
import {featureCatalog,featureDependencies,featureState,changeFeature,nextFeatureStep,type FeatureId,type SetupFacts} from '../../../lib/module-catalog';
import {changeFeatureSelection} from './actions';
import styles from './review.module.css';
export function FeaturesReview({classId,selected,facts,focus,readingSettings,available=featureCatalog.map(row=>row.id),preview=false,simulateFailure=false}:{classId:string;selected:string[];facts:SetupFacts;focus?:string;readingSettings?:React.ReactNode;available?:FeatureId[];preview?:boolean;simulateFailure?:boolean}){
 const menu=React.useContext(GuideMenu);
 const router=useRouter(),[selection,setSelection]=useState(selected),[busy,setBusy]=useState(false),[pending,setPending]=useState<FeatureId|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[uncertain,setUncertain]=useState(false);
 useEffect(()=>{if(!preview)setSelection(selected);},[selected,preview]);
 async function save(id:FeatureId,add:boolean){if(busy||uncertain)return;setBusy(true);setError('');setNotice('');try{const result=preview?{ok:!simulateFailure,message:simulateFailure?'示範儲存失敗。':'已儲存（示範）'}:await changeFeatureSelection(classId,id,add,selection);if(!result.ok){setError(result.message);setUncertain('uncertain' in result&&!!result.uncertain);return;}const nextSelection=changeFeature(selection,id,add);if(preview){const room=readDemoClassroom();if(room&&!saveDemoClassroom({...room,modules:nextSelection})){setError('瀏覽器無法保留預覽進度，請允許此分頁的儲存。');return;}}setSelection(nextSelection);setPending(null);setNotice(result.message);if(add){const target=featureState(id,nextSelection,facts)==='setting_up'?featureSetupUrl(id,preview):preview?featurePreviewUrl(featureCatalog.find(row=>row.id===id)!.href):featureCatalog.find(row=>row.id===id)!.href;router.push(target);}else if(!preview)router.refresh();}catch{setError('未收到結果，請重新整理核對。');setUncertain(true);}finally{setBusy(false);}}
 const path=(url:string)=>preview?featurePreviewUrl(url):url;
 const rows=featureCatalog.filter(row=>!['checklists','passport','reading','routines'].includes(row.id)&&(!focus||row.id===focus)&&(available.includes(row.id)||selection.includes(row.id)));
 return <main className={styles.page}><nav className={styles.heading} aria-label="返回工作台"><Link href={preview?'/demo/home':'/workspace/today'}>← 回到工作台</Link></nav><header className={styles.heading}><h1>{focus?'設定功能':'加入功能'}</h1>{focus&&<Link href={preview?'/demo/features':'/workspace/features'}>所有功能</Link>}</header><p className={styles.hint}>需要時再加入，設定可以稍後繼續。</p>
 {!focus&&menu&&menu.options.length>0&&<section className={styles.feature}>
  <h2>常用工具</h2><p className={styles.hint}>{menu.temporary?'選單變更暫時無法保存。':preview?'只調整這個分頁的選單。':'只調整這個瀏覽器的選單。'}</p>
  <div className={styles.heading}>{menu.options.map(item=>{
   const added=menu.selected.includes(item.href);
   return <button type="button" key={item.href} aria-pressed={added} className={added?styles.primary:undefined} onClick={()=>menu.toggle(item.href)}>{added?'✓ ':'＋ '}{item.label}{added?'（移出選單）':''}</button>;
  })}</div>
 </section>}
 {notice&&<p role="status" className={styles.success}>{notice}</p>}{error&&<p role="alert" className={styles.error}>{error}</p>}{uncertain&&<button onClick={()=>window.location.reload()}>重新整理核對</button>}
 <div className={styles.grid}>{rows.map(row=>{const unavailable=!available.includes(row.id),status=featureState(row.id,selection,facts),next=nextFeatureStep(row.id,facts),dependencies=featureDependencies(row.id).filter(key=>!selection.includes(key));const removed=selection.filter(key=>!changeFeature(selection,row.id,false).includes(key as FeatureId));return <section className={styles.feature} key={row.id} id={row.id} aria-busy={busy}><div className={styles.heading}><h2>{row.name}</h2><span className={status==='ready'?styles.ready:styles.hint}>{unavailable?'暫未開放':status==='ready'?'可使用':status==='setting_up'?'設定中':'未加入'}</span></div><p className={styles.hint}>{row.description}</p>
 {status==='not_added'?<>{dependencies.length>0&&<p className={styles.hint}>一起加入：{dependencies.map(key=>featureCatalog.find(r=>r.id===key)!.name).join('、')}</p>}<button className={styles.primary} disabled={busy||uncertain} onClick={()=>save(row.id,true)}>{busy?'儲存中…':'開始設定'}</button></>:<>{unavailable?<p>功能暫停，原資料保留。</p>:status==='setting_up'&&next?<div className={styles.next}><strong>下一步：{next.title}</strong><Link className={styles.primary} href={featureSetupUrl(row.id,preview)}>前往設定</Link></div>:<Link className={styles.primary} href={path(row.href)}>開始使用</Link>}{row.id==='periodic_checks'&&readingSettings}{<><button className={styles.remove} disabled={busy||uncertain} onClick={()=>setPending(pending===row.id?null:row.id)}>關閉功能</button>{pending===row.id&&<div className={styles.confirm}><p>{row.id==='levels'&&<>關閉後不再新增 XP，原有 XP 與商品等級門檻保留。 </>}關閉{removed.map(key=>featureCatalog.find(r=>r.id===key)!.name).join('、')}，資料保留。自動發扣與商店不會在重新加入時自動開啟。</p><div className={styles.heading}><button disabled={busy||uncertain} onClick={()=>save(row.id,false)}>{busy?'儲存中…':'確認關閉'}</button><button disabled={busy} onClick={()=>setPending(null)}>取消</button></div></div>}</>}</>}
 </section>;})}</div></main>;
}
