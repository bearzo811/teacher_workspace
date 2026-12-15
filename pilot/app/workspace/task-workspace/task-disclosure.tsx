'use client';
import {useState,type ReactNode} from 'react';
import styles from './view.module.css';
import {WorkspaceIcon} from '../workspace-icon';

/** Keep an opened editor mounted so folding it never discards unsaved input. */
export function TaskDisclosure({id,name,initiallyOpen=false,children}:{id:string;name:string;initiallyOpen?:boolean;children:ReactNode}){
 const [open,setOpen]=useState(initiallyOpen),[mounted,setMounted]=useState(initiallyOpen);
 return <section><div className={styles.managementRow}><strong>{name}</strong><button type="button" className={styles.editToggle} aria-label={`${open?'收合':'編輯'} ${name}`} aria-expanded={open} aria-controls={'edit-'+id} onClick={()=>{setMounted(true);setOpen(v=>!v);}}><WorkspaceIcon name="chevron" expanded={open}/> {open?'收合':'編輯'}</button></div><div id={'edit-'+id} hidden={!open}>{mounted&&children}</div></section>;
}
