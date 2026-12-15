'use client';
import React,{useState,type ReactNode} from 'react';
import styles from './contact-book.module.css';
/** Keep an open composer open after the server adds the first assignment. */
export function AddPanel({initialOpen,children,className,summary='＋ 新增作業'}:{initialOpen:boolean;children:ReactNode;className?:string;summary?:string}){
 const [open,setOpen]=useState(initialOpen);
 return <details data-guide-add="" className={`${styles.add} ${className??''}`} open={open} onToggle={event=>setOpen(event.currentTarget.open)}><summary>{summary}</summary>{children}</details>;
}
