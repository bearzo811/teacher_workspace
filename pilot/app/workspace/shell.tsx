'use client';
import {Suspense,useState,type ReactNode} from 'react';
import Link from 'next/link';
import {FeatureSetupReturn} from './features/setup/return-bar';
import {usePathname} from 'next/navigation';
import {activeWorkspaceNav,type WorkspaceNav} from '../../lib/workspace-navigation';
import styles from './workspace.module.css';
export function WorkspaceShell({children,className,items,displayReady,progressive=false}:{children:ReactNode;className:string;items:WorkspaceNav[];displayReady:boolean;progressive?:boolean}){
 const pathname=usePathname(),[open,setOpen]=useState(false),active=activeWorkspaceNav(pathname,items);
 if(pathname==='/workspace/debts/print')return <>{children}</>;
 const labels={daily:'',learning:'教學與學習',life:'班級生活',rewards:'獎勵與商店',settings:''};
 const current=pathname==='/workspace/features'?'加入功能':items.find(i=>i.href===active)?.label??'班級管理';
 return <div className={styles.root}>
  <a className={styles.skip} href="#workspace-content">跳到主要內容</a>
  <div className={`${styles.shell} ${styles.liveShell}`}>
   <aside className={styles.sidebar} aria-label="導師工作台導覽">
    <Link className={styles.brand} href="/workspace/today">Teacher Workspace<span>導師工作台</span></Link>
    <div className={styles.classroom}><span className={styles.classMark} aria-hidden="true">班</span><strong>{className}</strong></div>
    <button type="button" className={styles.menuToggle} aria-expanded={open} aria-controls="workspace-navigation" onClick={()=>setOpen(v=>!v)}>{open?'收起功能導覽':'展開功能導覽'}</button>
    <div className={styles.navBody} data-expanded={open} id="workspace-navigation"><nav aria-label="老師工作台">{(['daily','learning','life','rewards'] as const).map(group=>{const entries=items.filter(i=>i.group===group);return entries.length?<div key={group}>{labels[group]&&<p className={styles.navHeading}>{labels[group]}</p>}{entries.map(item=><Link key={item.href} href={item.href} aria-current={active===item.href?'page':undefined} className={active===item.href?styles.currentNav:undefined} onClick={()=>setOpen(false)}>{item.label}{item.setup&&<small className={styles.setupBadge}>繼續設定</small>}</Link>)}</div>:null;})}</nav><div className={styles.navBottom}>{progressive&&<Link href="/workspace/features" onClick={()=>setOpen(false)}>＋加入功能</Link>}<Link href="/workspace/settings" aria-current={active==='/workspace/settings'?'page':undefined} onClick={()=>setOpen(false)}>班級與功能設定</Link><Link href="/guide">使用說明</Link></div></div>
   </aside>
   <div className={styles.workspace}><header className={styles.topbar}><span>{className} <span className={styles.muted}>／ {current}</span></span>{displayReady&&<Link href="/workspace/displays">教室大屏設定 ↗</Link>}</header><div id="workspace-content" tabIndex={-1} className={pathname==='/workspace/today'?styles.content:styles.legacyContent}>{progressive&&<Suspense fallback={null}><FeatureSetupReturn/></Suspense>}{children}</div></div>
  </div>
 </div>;
}
