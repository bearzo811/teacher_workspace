'use client';
import type {ReactNode} from 'react';
import {usePathname} from 'next/navigation';
import ui from './visual.module.css';
/** Route allowlist deliberately excludes printing and unfinished visual integrations. */
export function WorkspaceVisualContent({children}:{children:ReactNode}){
 const path=usePathname();
 return ['/workspace/debts'].includes(path)?<div className={ui.surface}>{children}</div>:<>{children}</>;
}
