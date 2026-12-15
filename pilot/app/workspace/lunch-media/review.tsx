'use client';
import React,{useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {youtubeVideoId,type LunchMedia} from '../../../lib/lunch-media';
import {saveMediaReview,type MediaResult} from './review-action';
import styles from './review.module.css';
export function MediaReview({classId,initial,backpack=false,preview=false,simulateFailure=false}:{classId:string;initial:LunchMedia;backpack?:boolean;preview?:boolean;simulateFailure?:boolean}){
 const router=useRouter(),[current,setCurrent]=useState(initial),[url,setUrl]=useState(initial.video_id?`https://www.youtube.com/watch?v=${initial.video_id}`:''),[title,setTitle]=useState(initial.title),[busy,setBusy]=useState<'set'|'stop'|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[unknown,setUnknown]=useState(false),lock=useRef(false),requests=useRef({set:'',stop:''}),result=useRef<HTMLParagraphElement|null>(null);
 useEffect(()=>{if(!preview){setCurrent(initial);setUnknown(false);}},[initial,preview]);
 async function save(mode:'set'|'stop'){if(lock.current||unknown)return;const video=mode==='set'?youtubeVideoId(url):null;if(mode==='set'&&!video){setError('請貼上單一 YouTube 影片連結。');return;}lock.current=true;setBusy(mode);setError('');setNotice('');if(!requests.current[mode])requests.current[mode]=crypto.randomUUID();
 try{let response:MediaResult;if(preview){await new Promise(resolve=>setTimeout(resolve,300));response=simulateFailure?{ok:false,message:'示範儲存失敗，輸入與設定保留。'}:{ok:true,message:mode==='stop'?'影音已清空（示範）。':'已送出播放設定（示範）。',media:{video_id:video,title:mode==='stop'?'':title.trim(),version:current.version+1}};}else{const form=new FormData();Object.entries({classId,mode,version:String(current.version),requestId:requests.current[mode],url,title}).forEach(([key,value])=>form.set(key,value));response=await saveMediaReview(form);}
 if(!response.ok){setError(response.message);return;}if(response.media){setCurrent(response.media);if(mode==='stop'){setUrl('');setTitle('');}}else setUnknown(true);requests.current={set:'',stop:''};setNotice(response.message);setTimeout(()=>result.current?.focus(),0);if(!preview)router.refresh();
 }catch{setError('未收到結果，請核對設定後重試。');}finally{lock.current=false;setBusy(null);}}
 function ended(){setCurrent(old=>({...old,video_id:null,title:'',version:old.version+1}));setNotice('示範：播放結束，已自動清空。');requests.current={set:'',stop:''};}
 return <main className={styles.page} aria-busy={!!busy}><h1>午餐影音</h1>{backpack&&<nav className={styles.links}><Link href={preview?'/demo/backpacks':'/workspace/backpacks'}>學生背包</Link></nav>}
 <section className={styles.current}><strong>{unknown?'目前設定待核對':current.video_id?current.title||'已指定 YouTube 影片':'目前沒有影片'}</strong>{current.video_id&&!unknown&&<><a href={`https://www.youtube.com/watch?v=${encodeURIComponent(current.video_id)}`} target="_blank" rel="noopener noreferrer">查看影片</a><button type="button" disabled={!!busy} onClick={()=>void save('stop')}>{busy==='stop'?'停止中…':'停止並清空'}</button>{preview&&<button type="button" disabled={!!busy} onClick={ended}>模擬播放結束</button>}</>}</section>
 <p role="status" ref={result} tabIndex={-1} className={styles.notice}>{notice}</p>{error&&<p role="alert" className={styles.error}>{error}</p>}{unknown&&<button type="button" onClick={()=>window.location.reload()}>重新整理核對</button>}
 <form className={styles.form} onSubmit={event=>{event.preventDefault();void save('set');}}><label>YouTube 影片連結<input name="url" type="url" required value={url} placeholder="https://www.youtube.com/watch?v=…" disabled={!!busy} onChange={event=>setUrl(event.target.value)}/></label><label>歌名／影片名稱（選填）<input name="title" maxLength={120} value={title} disabled={!!busy} onChange={event=>setTitle(event.target.value)}/></label><button className={styles.primary} disabled={!!busy||unknown}>{busy==='set'?'送出中…':'送出播放設定'}</button></form>
 <p className={styles.secondary}>播放結束後自動清空。若未自動播放，請在電子白板按播放鍵。</p>
 <details className={styles.help}><summary>點歌怎麼使用？</summary><ol><li>在學生背包核銷點歌獎品。</li><li>選好 YouTube 影片，貼上連結並送出。</li><li>電子白板午餐頁會讀取設定；瀏覽器可能需要手動按播放。</li></ol><p>歌名不能取代影片連結。這裡不會再次扣金幣或核銷獎品。</p></details>
 </main>;
}
