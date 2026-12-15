'use client';
import type {ReactNode} from 'react';
import {usePathname} from 'next/navigation';
import ui from './visual.module.css';
/** Shared teacher appearance; Today and paper layouts own their presentation. */
export function WorkspaceVisualContent({children}:{children:ReactNode}){
 const path=usePathname();
 // Printing keeps its existing paper layout; every teacher route shares one appearance.
 return path==='/workspace/today'||path==='/workspace/debts/print'?<>{children}</>:<div className={ui.surface}>{children}</div>;
}
