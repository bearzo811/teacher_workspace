'use client';
import React,{useEffect,useRef,useState,type ReactNode} from 'react';
import styles from './home-showcase.module.css';
import display from './display/display.module.css';
export function HomeShowcaseFrame({scenes}:{scenes:{id:string;label:string;caption:string;content:ReactNode}[]}){
 const [selected,setSelected]=useState(0),[scale,setScale]=useState(.4),host=useRef<HTMLDivElement>(null);
 useEffect(()=>{const node=host.current;if(!node)return;const observer=new ResizeObserver(()=>setScale(node.clientWidth/1280));observer.observe(node);return()=>observer.disconnect();},[]);
 return <figure className={styles.showcase} aria-label="教室大屏畫面示範"><div className={styles.choices} role="group" aria-label="切換使用情境">{scenes.map((scene,i)=><button type="button" key={scene.id} aria-pressed={selected===i} onClick={()=>setSelected(i)}>{scene.label}</button>)}</div><div ref={host} className={styles.window}><div className={`${styles.screen} ${display.surface}`} aria-hidden="true" inert style={{transform:`scale(${scale})`}}><div className={styles.content}>{scenes[selected].content}</div><div id="display-seat-dock" className={styles.dock}/></div></div><figcaption>{scenes[selected].caption}</figcaption></figure>;
}
