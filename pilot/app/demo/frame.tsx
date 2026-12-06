'use client';
import React,{Suspense,useEffect,useState,type ReactNode} from 'react';
import Link from 'next/link';
import {usePathname,useSearchParams} from 'next/navigation';
import {readDemoClassroom} from '../../lib/demo-classroom';
import {featureCatalog} from '../../lib/module-catalog';
import {featureSetupUrl} from '../../lib/feature-setup';
import styles from './frame.module.css';
function DemoNavigation(){const params=useSearchParams(),feature=featureCatalog.find(row=>row.id===params.get('setup'));return <nav className={styles.nav} aria-label="示範工作台導覽"><Link href="/demo/home">← 回到工作台</Link>{feature?<Link href={featureSetupUrl(feature.id,true)}>繼續{feature.name}設定</Link>:<Link href="/demo/features">加入功能</Link>}<span>此頁為功能操作示意</span></nav>;}
export function DemoFrame({children}:{children:ReactNode}){const path=usePathname(),[hasRoom,setHasRoom]=useState(false);useEffect(()=>setHasRoom(!!readDemoClassroom()),[path]);const ownNavigation=path==='/demo/start'||path==='/demo/home'||path.startsWith('/demo/features'),active=hasRoom&&!ownNavigation;return <div className={active?styles.active:undefined}>{active&&<Suspense fallback={null}><DemoNavigation/></Suspense>}{children}</div>;}
