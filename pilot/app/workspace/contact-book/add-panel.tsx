'use client';
import React,{useState,type ReactNode} from 'react';
import styles from './contact-book.module.css';
export function AssignmentPanel({children,className}:{children:ReactNode;className?:string}){
 return <div data-guide-add="" className={`${styles.add} ${className??''}`}>{children}</div>;
}

export function AddPanel({initialOpen,children,className,summary}:{initialOpen:boolean;children:ReactNode;className?:string;summary:string}){
 const [open,setOpen]=useState(initialOpen);
 return <details data-guide-add="" className={`${styles.add} ${className??''}`} open={open} onToggle={event=>setOpen(event.currentTarget.open)}><summary>{summary}</summary>{children}</details>;
}
