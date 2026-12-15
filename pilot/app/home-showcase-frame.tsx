'use client';
import React,{useEffect,useRef,useState,type ReactNode} from 'react';
import styles from './home-showcase.module.css';
import display from './display/display.module.css';
import typography from './workspace/typography.module.css';
export function HomeShowcaseFrame({scenes}:{scenes:{id:string;group:'display'|'teacher';label:string;caption:string;content:ReactNode}[]}){
 const [selected,setSelected]=useState(0),[scale,setScale]=useState(.4),host=useRef<HTMLDivElement>(null);
 useEffect(()=>{const node=host.current;if(!node)return;const observer=new ResizeObserver(()=>setScale(node.clientWidth/1280));observer.observe(node);return()=>observer.disconnect();},[]);
 const current=scenes[selected],group=current.group;
 return <figure className={styles.showcase} aria-label="產品實際介面示範"><div className={styles.choices} role="group" aria-label="切換展示類別">{(['display','teacher'] as const).map(value=><button type="button" key={value} aria-pressed={group===value} onClick={()=>setSelected(scenes.findIndex(scene=>scene.group===value))}>{value==='display'?'教室大屏':'老師後台'}</button>)}</div><div className={styles.sceneChoice}><label htmlFor="home-scene">展示畫面</label><select id="home-scene" value={current.id} onChange={event=>setSelected(scenes.findIndex(scene=>scene.id===event.target.value))}>{scenes.filter(scene=>scene.group===group).map(scene=><option key={scene.id} value={scene.id}>{scene.label}</option>)}</select></div><div ref={host} className={styles.window}><div className={`${styles.screen} ${group==='display'?display.surface:typography.teacher} ${group==='teacher'?styles.teacherScreen:''}`} aria-hidden="true" inert style={{transform:`scale(${scale})`}}><div className={styles.content}>{current.content}</div>{group==='display'&&<div id="display-seat-dock" className={styles.dock}/>}</div></div><figcaption><span className={styles.fullCaption}>{current.caption}</span><span className={styles.shortCaption}>虛構示範｜{current.label}</span></figcaption></figure>;
}
