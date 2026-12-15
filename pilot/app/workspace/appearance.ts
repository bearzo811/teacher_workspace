import base from './workspace.module.css';
import calm from './calm.module.css';
import typography from './typography.module.css';

/** Preserve shared class identities while attaching the approved teacher appearance. */
export const todayStyles=Object.fromEntries(Object.entries(base).map(([key,value])=>[key,`${value} ${calm[key]??''} ${key==='root'?typography.teacher:''}`])) as typeof base;
