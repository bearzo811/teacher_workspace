'use client';
import React,{useEffect,useState,type ReactNode} from 'react';
import {usePathname} from 'next/navigation';
import {readDemoClassroom,type DemoClassroom} from '../../lib/demo-classroom';
import {demoSetupFacts} from '../../lib/demo-setup';
import {progressiveWorkspaceNavigation} from '../../lib/workspace-navigation';
import {featurePreviewUrl} from '../../lib/feature-setup';
import {WorkspaceShell} from '../workspace/shell';
import styles from './frame.module.css';
import contactUi from '../workspace/contact-book/visual.module.css';
import ui from '../workspace/visual.module.css';
import {todayStyles} from '../workspace/appearance';
const visualPaths=['/demo/contact-book','/demo/students','/demo/display-settings','/demo/periodic','/demo/life-overview','/demo/teacher-tools','/demo/term-reuse','/demo/life-management','/demo/reward-settings','/demo/absence-policy','/demo/features','/demo/features/setup','/demo/display-public-fields','/demo/contact-collections','/demo/checklists','/demo/shop/settings','/demo/homework','/demo/contact-basic','/demo/task-workspace','/demo/tools','/demo/grades','/demo/debts','/demo/passports','/demo/reading','/demo/newspaper','/demo/attendance','/demo/routines','/demo/duty','/demo/duty/covers','/demo/shop','/demo/backpacks','/demo/calendar','/demo/settings','/demo/rewards','/demo/lunch-media'];
const flags=Object.fromEntries(['CONTACT_BOOK','HOMEWORK_CHECKS','WORKBOOKS','CALENDAR','PASSPORTS','READING','ROUTINES','DUTY_PLANNER','REWARD_LEDGER','REWARD_RULES','BACKPACK','SHOP_CATALOG','PURCHASE_ENGINE','ATTENDANCE','LUNCH_MEDIA'].map(name=>[`PILOT_${name}_ENABLED`,'true']));
export function DemoFrame({children}:{children:ReactNode}){const path=usePathname(),[room,setRoom]=useState<DemoClassroom|null>(null);useEffect(()=>{const load=()=>setRoom(readDemoClassroom());load();window.addEventListener('demo-classroom-updated',load);return()=>window.removeEventListener('demo-classroom-updated',load);},[path]);const content=visualPaths.includes(path)?<div className={ui.surface}>{children}</div>:children;if(!room||path==='/demo/start'||(path==='/demo/workspace'||path==='/demo/workspace/calm'))return visualPaths.includes(path)?<div className={todayStyles.root}>{content}</div>:<>{content}</>;const items=progressiveWorkspaceNavigation(room.modules,flags,demoSetupFacts(room)).map(item=>({...item,href:item.href.startsWith('/workspace/features/setup')?item.href.replace('/workspace','/demo'):item.href==='/workspace/today'?'/demo/home':item.href.startsWith('/workspace/settings')?'/demo/home#roster':featurePreviewUrl(item.href)}));return <div className={['/demo/contact-basic','/demo/homework',...visualPaths].includes(path)?contactUi.frame:undefined}><WorkspaceShell className={room.name} items={items} displayReady={false} preview><div className={styles.active}>{!['/demo/homework',...visualPaths].includes(path)&&<p className={styles.nav}>虛構預覽，資料只保留在目前分頁。</p>}{content}</div></WorkspaceShell></div>;}
