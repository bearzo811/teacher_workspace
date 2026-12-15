'use client';
import React,{useEffect,useRef,useState,type ReactNode} from 'react';
import styles from './home-showcase.module.css';
import display from './display/display.module.css';
import typography from './workspace/typography.module.css';
export function HomeShowcaseFrame({scenes}:{scenes:{id:string;group:'display'|'teacher';label:string;caption:string;content:ReactNode}[]}){
 const [selected,setSelected]=useState(0),[scale,setScale]=useState(.4),[playing,setPlaying]=useState(false),[hovered,setHovered]=useState(false),[visible,setVisible]=useState(true),host=useRef<HTMLDivElement>(null),touch=useRef<{x:number;y:number}|null>(null);
 useEffect(()=>{const node=host.current;if(!node)return;const observer=new ResizeObserver(()=>setScale(node.clientWidth/1280));observer.observe(node);return()=>observer.disconnect();},[]);
 useEffect(()=>{const motion=matchMedia('(prefers-reduced-motion: reduce)');setPlaying(!motion.matches);const reduce=()=>{if(motion.matches)setPlaying(false);};motion.addEventListener('change',reduce);const visibility=()=>setVisible(!document.hidden);visibility();document.addEventListener('visibilitychange',visibility);return()=>{motion.removeEventListener('change',reduce);document.removeEventListener('visibilitychange',visibility);};},[]);
 useEffect(()=>{if(!playing||hovered||!visible||scenes.length<2)return;const timer=setInterval(()=>setSelected(index=>(index+1)%scenes.length),6000);return()=>clearInterval(timer);},[playing,hovered,visible,scenes.length]);
 const current=scenes[selected],group=current.group;
 function choose(index:number){setPlaying(false);setSelected((index+scenes.length)%scenes.length);}
 return <figure className={styles.showcase} role="region" aria-roledescription="輪播" aria-label="產品實際介面示範" onMouseEnter={()=>setHovered(true)} onMouseLeave={()=>setHovered(false)} onFocusCapture={()=>setPlaying(false)} onKeyDown={event=>{if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();choose(selected+(event.key==='ArrowRight'?1:-1));}}}>
 <div className={styles.heading}><span>{group==='display'?'教室大屏':'老師後台'}</span><strong>{current.label}</strong></div>
 <div ref={host} className={styles.window} onPointerDown={event=>{if(event.pointerType==='touch')touch.current={x:event.clientX,y:event.clientY};}} onPointerCancel={()=>{touch.current=null;}} onPointerUp={event=>{const start=touch.current;touch.current=null;if(start&&Math.abs(event.clientX-start.x)>40&&Math.abs(event.clientX-start.x)>Math.abs(event.clientY-start.y))choose(selected+(event.clientX<start.x?1:-1));}}>
 <div key={current.id} className={`${styles.screen} ${group==='display'?display.surface:typography.teacher} ${group==='teacher'?styles.teacherScreen:''}`} aria-hidden="true" inert style={{transform:`scale(${scale})`}}><div className={styles.content}>{current.content}</div>{group==='display'&&<div id="display-seat-dock" className={styles.dock}/>}</div></div>
 <figcaption aria-live={playing?'off':'polite'}><span className={styles.fullCaption}>{current.caption}</span><span className={styles.shortCaption}>虛構示範｜{current.label}</span></figcaption>
 <div className={styles.controls}><button type="button" aria-label="上一張" onClick={()=>choose(selected-1)}>‹</button><div className={styles.dots} role="group" aria-label="選擇展示畫面">{scenes.map((scene,i)=><button type="button" key={scene.id} aria-label={`第 ${i+1} 張：${scene.label}`} aria-current={i===selected?'true':undefined} onClick={()=>choose(i)}><span/></button>)}</div><button type="button" aria-label="下一張" onClick={()=>choose(selected+1)}>›</button><button type="button" className={styles.play} aria-label={playing?'暫停輪播':'播放輪播'} onClick={()=>setPlaying(value=>!value)}>{playing?'暫停':'播放'}</button></div>
 </figure>;
}
