'use client';
import type {ReactNode} from 'react';
import {usePathname} from 'next/navigation';
import ui from './visual.module.css';
/** Route allowlist deliberately excludes printing and unfinished visual integrations. */
export function WorkspaceVisualContent({children}:{children:ReactNode}){
 const path=usePathname();
 return ['/workspace/life-tasks','/workspace/periodic-checks','/workspace/grades','/workspace/debts','/workspace/reading','/workspace/passports','/workspace/attendance','/workspace/routines','/workspace/duty','/workspace/duty/covers','/workspace/shop','/workspace/backpacks','/workspace/calendar','/workspace/settings','/workspace/rewards','/workspace/rewards/rules','/workspace/workbooks','/workspace/lunch-media','/workspace/displays'].includes(path)?<div className={ui.surface}>{children}</div>:<>{children}</>;
}
