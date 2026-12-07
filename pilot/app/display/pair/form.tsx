"use client";
import React,{useActionState,useState} from 'react';
import styles from '../display.module.css';
import {normalizePairingCode} from '../../../lib/pairing-code';
import {pairDisplay} from './actions';
export function DisplayPairForm({shortCode=false}:{shortCode?:boolean}){
 const [state,action,pending]=useActionState(pairDisplay,{}),[code,setCode]=useState('');
 return <form className={styles.pairForm} action={action} aria-busy={pending}><label>{shortCode?'六位數配對碼':'一次性配對碼'}<input value={code} onChange={event=>setCode(event.target.value)} disabled={pending} aria-describedby={state.error?'pair-hint pair-error':'pair-hint'} name="code" inputMode={shortCode?'numeric':'text'} autoComplete="off" maxLength={shortCode?9:32} required spellCheck={false} placeholder={shortCode?'123 456':undefined}/></label><p id="pair-hint">{shortCode?'輸入老師電腦上顯示的 6 位數，空格可省略。':'輸入老師提供的完整配對碼。'}</p><button disabled={pending||shortCode&&!normalizePairingCode(code)}>{pending?'配對中…':'配對這台白板'}</button>{state.error&&<p id="pair-error" role="alert">{state.error}</p>}</form>;
}
