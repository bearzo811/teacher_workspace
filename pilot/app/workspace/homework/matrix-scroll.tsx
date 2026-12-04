'use client';
import React,{useEffect,useRef,useState,type ReactNode} from 'react';
import styles from './review.module.css';
export function MatrixScroll({children,completion}:{children:ReactNode;completion:boolean}){
 const grid=useRef<HTMLDivElement>(null),rail=useRef<HTMLDivElement>(null),[size,setSize]=useState({range:0,spacer:0}),[edges,setEdges]=useState({start:true,end:false});
 function sync(from:HTMLDivElement,to:HTMLDivElement|null){if(to&&Math.abs(to.scrollLeft-from.scrollLeft)>1)to.scrollLeft=from.scrollLeft;const node=grid.current;if(node){const start=node.scrollLeft<=1,end=node.scrollLeft>=node.scrollWidth-node.clientWidth-1;setEdges(old=>old.start===start&&old.end===end?old:{start,end});}}
 useEffect(()=>{const node=grid.current;if(!node)return;const measure=()=>{const range=Math.max(0,node.scrollWidth-node.clientWidth),spacer=range+(rail.current?.clientWidth??0);setSize(old=>old.range===range&&old.spacer===spacer?old:{range,spacer});sync(node,rail.current);};const observer=new ResizeObserver(measure);observer.observe(node);if(node.firstElementChild)observer.observe(node.firstElementChild);if(rail.current)observer.observe(rail.current);measure();return()=>observer.disconnect();},[]);
 function move(direction:number){const node=grid.current;if(node)node.scrollBy({left:direction*Math.max(180,node.clientWidth-(completion?220:132))});}
 return <div className={styles.matrix}>
 <div className={styles.scrollTools} hidden={!size.range} aria-label="左右移動作業表"><button type="button" aria-label="向左查看作業" disabled={edges.start} onClick={()=>move(-1)}>←</button><div className={styles.topScroll} ref={rail} tabIndex={0} role="region" aria-label="作業表上方橫向捲軸" onScroll={e=>sync(e.currentTarget,grid.current)}><div style={{width:size.spacer,height:1}}/></div><button type="button" aria-label="向右查看作業" disabled={edges.end} onClick={()=>move(1)}>→</button></div>
 <div ref={grid} className={styles.scroll} data-completion={completion} role="region" aria-label="全班作業狀態矩陣，可上下與左右捲動" tabIndex={0} onScroll={e=>sync(e.currentTarget,rail.current)}>{children}</div></div>;
}
