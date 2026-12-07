"use client";
import React,{useActionState,useState} from 'react';
import styles from '../display.module.css';
import {pairDisplay} from './actions';
export function DisplayPairForm(){const [state,action,pending]=useActionState(pairDisplay,{}),[code,setCode]=useState('');return <form className={styles.pairForm} action={action} aria-busy={pending}><label>一次性配對碼 <input value={code} onChange={event=>setCode(event.target.value)} disabled={pending} aria-describedby={state.error?'pair-error':undefined} name="code" autoComplete="off" maxLength={32} required spellCheck={false}/></label> <button disabled={pending}>{pending?'配對中…':'配對這台白板'}</button>{state.error&&<p id="pair-error" role="alert">{state.error}</p>}</form>;}
