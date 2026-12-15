import React from 'react';
import styles from './icon.module.css';
type IconName='chevron'|'star'|'up'|'down'|'external';
const paths:Record<IconName,string>={chevron:'m6 9 6 6 6-6',star:'m12 3 2.78 5.63 6.22.9-4.5 4.39 1.06 6.2L12 17.2l-5.56 2.92 1.06-6.2L3 9.53l6.22-.9L12 3Z',up:'m6 12 6-6 6 6M12 6v14',down:'m6 12 6 6 6-6M12 18V4',external:'M14 4h6v6M20 4l-9 9M10 4H4v16h16v-6'};
/** Decorative only: the enclosing control supplies its accessible name and state. */
export function WorkspaceIcon({name,expanded=false,filled=false}:{name:IconName;expanded?:boolean;filled?:boolean}){
 return <svg className={`${styles.icon} ${name==='chevron'?styles.disclosure:''}`} data-expanded={expanded||undefined} width="20" height="20" viewBox="0 0 24 24" fill={filled?'currentColor':'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={paths[name]}/></svg>;
}
