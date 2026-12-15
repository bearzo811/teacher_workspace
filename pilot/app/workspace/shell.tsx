'use client';
import {GuideMenu,useSidebar} from './onboarding/navigation';
import {Suspense,useState,useEffect,useRef,type ReactNode} from 'react';
import Link from 'next/link';
import {FeatureSetupReturn} from './features/setup/return-bar';
import {featureCatalog} from '../../lib/module-catalog';
import {usePathname,useSearchParams} from 'next/navigation';
import {activeWorkspaceNav,type WorkspaceNav} from '../../lib/workspace-navigation';
import {todayStyles} from './appearance';
import {WorkspaceIcon} from './workspace-icon';
import {OpenTeacherDisplay} from './open-display';
function LocationLabel({pathname,fallback}:{pathname:string;fallback:string}){const params=useSearchParams(),feature=pathname.endsWith('/features/setup')?featureCatalog.find(row=>row.id===params.get('feature')):null;return <>{feature?.name??fallback}</>;}
export function WorkspaceShell({children,className,items:source,scope="",starter=false,displayReady,directDisplayReady=false,progressive=false,preview=false,developer=false}:{scope?:string;starter?:boolean;children:ReactNode;className:string;items:WorkspaceNav[];displayReady:boolean;directDisplayReady?:boolean;progressive?:boolean;preview?:boolean;developer?:boolean}){
 const {items,focused,menu}=useSidebar(source,scope,starter,preview,progressive||preview);
 const catalog=preview?'/demo/features':'/workspace/features';
 const path=(value:string)=>preview?(value==='/workspace/today'?'/demo/home':value==='/workspace/settings'?'/demo/settings':value==='/workspace/displays'?'/demo/display-settings':value):value;
 const pathname=usePathname(),[open,setOpen]=useState(false),active=activeWorkspaceNav(pathname,items);
 const contactTour=focused&&(pathname==='/workspace/contact-book'||pathname==='/demo/contact-basic');
 const styles=todayStyles;
 const activeGroup=items.find(i=>i.href===active)?.group;
 const [groups,setGroups]=useState<Record<string,boolean>>(()=>({learning:activeGroup==='learning',life:activeGroup==='life',rewards:activeGroup==='rewards'}));
 useEffect(()=>{const saved:Record<string,boolean>={};try{const value=JSON.parse(localStorage.getItem('pilot-navigation-groups')??'{}');for(const key of ['learning','life','rewards'])if(typeof value[key]==='boolean')saved[key]=value[key];}catch{}const route=window.location.pathname+window.location.search,group=items.find(i=>i.href===active||i.href===route)?.group;setGroups(old=>({...old,...saved,...(group&&group!=='daily'&&group!=='settings'?{[group]:true}:{})}));},[pathname,active,items]);
 function toggleGroup(group:string){setGroups(old=>{const next={...old,[group]:!old[group]};try{localStorage.setItem('pilot-navigation-groups',JSON.stringify(next));}catch{}return next;});}
 const favoriteKey=preview?'pilot-demo-favorites':'pilot-workspace-favorites';
 const [favorites,setFavorites]=useState<string[]>([]),[sorting,setSorting]=useState(false),[feedback,setFeedback]=useState('');
 const favoriteButtons=useRef(new Map<string,HTMLButtonElement>());
 useEffect(()=>{if(!feedback)return;const timer=setTimeout(()=>setFeedback(''),2500);return()=>clearTimeout(timer);},[feedback]);
 useEffect(()=>{try{const value=JSON.parse(localStorage.getItem(favoriteKey)??'[]');if(Array.isArray(value))setFavorites([...new Set(value.filter((v):v is string=>typeof v==='string'&&v!=='/workspace/today'&&v!=='/demo/home'))]);}catch{}},[favoriteKey]);
 const itemKey=(item:WorkspaceNav)=>item.href.includes('/features/setup?feature=')?featureCatalog.find(f=>f.id===item.href.split('feature=')[1])?.href??item.href:item.href;
 function saveFavorites(next:string[]){setFavorites(next);try{localStorage.setItem(favoriteKey,JSON.stringify(next));}catch{}}
 function toggleFavorite(item:WorkspaceNav){const key=itemKey(item),removing=favorites.includes(key);saveFavorites(removing?favorites.filter(v=>v!==key):[...favorites,key]);if(removing)setGroups(old=>({...old,[item.group]:true}));setFeedback(removing?`已將${item.label}移回原分類`:`已將${item.label}移至我的常用`);requestAnimationFrame(()=>favoriteButtons.current.get(key)?.focus());}
 function moveFavorite(key:string,direction:number){const visible=favorites.filter(k=>items.some(i=>itemKey(i)===k)),target=visible[visible.indexOf(key)+direction];if(!target)return;const next=[...favorites],a=next.indexOf(key),b=next.indexOf(target);[next[a],next[b]]=[next[b],next[a]];saveFavorites(next);}
 function renderEntry(item:WorkspaceNav,favorite=false){if(contactTour&&item.group==='daily'){
  if(item.href!==active)return null;
  return <Link key={item.href} href="#workspace-content" aria-current="page" className={styles.currentNav} onClick={()=>setOpen(false)}>{item.label}</Link>;
 }if(item.group==='daily')return <Link key={item.href} href={item.href} aria-current={active===item.href?'page':undefined} className={active===item.href?styles.currentNav:undefined} onClick={()=>setOpen(false)}>{item.label}</Link>;const key=itemKey(item),index=favorites.indexOf(key),visible=favorites.filter(k=>items.some(i=>itemKey(i)===k)),position=visible.indexOf(key);return <div key={item.href} className={styles.navEntry}><Link href={item.href} aria-current={active===item.href?'page':undefined} className={active===item.href?styles.currentNav:undefined} onClick={()=>setOpen(false)}>{item.label}{item.inactive&&<small className={styles.setupBadge}>未啟用</small>}{item.setup&&!item.inactive&&<small className={styles.setupBadge}>繼續設定</small>}</Link><button ref={node=>{if(node)favoriteButtons.current.set(key,node);}} className={styles.favoriteButton} type="button" aria-pressed={index>=0} aria-label={(index>=0?'從常用移除':'加入常用')+'：'+item.label} title={index>=0?'從常用移除':'加入常用'} onClick={()=>toggleFavorite(item)}><WorkspaceIcon name="star" filled={index>=0}/></button>{favorite&&sorting&&<div className={styles.favoriteOrder}><button type="button" disabled={position===0} aria-label={'將'+item.label+'往前移'} onClick={()=>moveFavorite(key,-1)}><WorkspaceIcon name="up"/></button><button type="button" disabled={position===visible.length-1} aria-label={'將'+item.label+'往後移'} onClick={()=>moveFavorite(key,1)}><WorkspaceIcon name="down"/></button></div>}</div>;}
 const favoriteItems=favorites.map(key=>items.find(i=>itemKey(i)===key)).filter((i):i is WorkspaceNav=>!!i&&i.group!=='daily');
 const labels={daily:'',learning:'教學與學習',life:'班級生活',rewards:'獎勵與商店',settings:''};
 const current=pathname===catalog?'新增功能':source.find(i=>i.href===activeWorkspaceNav(pathname,source))?.label??'班級管理';
 if(pathname==='/workspace/debts/print')return <>{children}</>;
 return <div className={styles.root}>
  <a className={styles.skip} href="#workspace-content">跳到主要內容</a>
  <div className={`${styles.shell} ${styles.liveShell}`}>
   <aside className={styles.sidebar} aria-label="導師工作台導覽">
    <Link className={styles.brand} href={path('/workspace/today')}>FTT<span>For Taiwan Teacher</span></Link>
    <button type="button" className={styles.menuToggle} aria-expanded={open} aria-controls="workspace-navigation" onClick={()=>setOpen(v=>!v)}>{open?'收起功能導覽':'展開功能導覽'}</button>
    <div className={styles.navBody} data-expanded={open} id="workspace-navigation"><nav aria-label="老師工作台">{items.filter(item=>item.group==='daily').map(item=>renderEntry(item))}{favoriteItems.length>0&&<div className={styles.navGroup}><div className={styles.favoriteHeading}><p className={styles.navHeading}>我的常用</p><button type="button" aria-pressed={sorting} onClick={()=>setSorting(v=>!v)}>{sorting?'完成':'排序'}</button></div>{favoriteItems.map(item=>renderEntry(item,true))}</div>}{(['learning','life','rewards'] as const).map(group=>{const entries=items.filter(i=>i.group===group&&!favorites.includes(itemKey(i)));if(entries.length===1)return renderEntry(entries[0]);return entries.length?<div key={group} className={styles.navGroup}>{labels[group]&&<button type="button" className={styles.navGroupToggle} aria-expanded={!!groups[group]} aria-controls={'navigation-'+group} onClick={()=>toggleGroup(group)}><span>{labels[group]}</span><WorkspaceIcon name="chevron" expanded={!!groups[group]}/></button>}<div id={'navigation-'+group} hidden={!groups[group]}>{entries.map(item=>renderEntry(item))}</div></div>:null;})}{(progressive||preview)&&!focused&&<Link href={catalog} className={pathname===catalog?styles.currentNav:undefined} onClick={()=>setOpen(false)}>＋ 新增功能</Link>}</nav><p role="status" className={styles.navFeedback}>{feedback}</p><div className={styles.navBottom}><Link href={path('/workspace/settings')} aria-current={active==='/workspace/settings'?'page':undefined} onClick={()=>setOpen(false)}>{focused?'班級設定':'班級與功能設定'}</Link>{!focused&&<Link href="/guide">使用說明</Link>}{!focused&&developer&&!preview&&<Link href="/developer">開發者管理</Link>}</div></div>
   </aside>
   <div className={styles.workspace}><header className={styles.topbar}><span>{className} <span className={styles.muted}>／ <Suspense fallback={current}><LocationLabel pathname={pathname} fallback={current}/></Suspense></span></span>{!focused&&displayReady&&<div className={styles.displayLinks}>{!preview&&directDisplayReady&&<OpenTeacherDisplay/>}<Link href={path('/workspace/displays')}>電子白板設定</Link></div>}</header><div id="workspace-content" tabIndex={-1} className={pathname==='/workspace/today'||pathname==='/demo/home'?styles.content:styles.legacyContent}>{progressive&&<Suspense fallback={null}><FeatureSetupReturn/></Suspense>}<GuideMenu.Provider value={menu}>{children}</GuideMenu.Provider></div></div>
  </div>
 </div>;
}
