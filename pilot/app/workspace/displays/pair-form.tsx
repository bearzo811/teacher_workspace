"use client";
import {useActionState,useState} from 'react';
import Link from 'next/link';
import {createPairing,type PairingState} from './actions';
import {formatPairingCode} from '../../../lib/pairing-code';
import {taipeiTimestamp} from '../../../lib/time';
export function PairForm({classId}:{classId:string}){
 const [state,action,pending]=useActionState<PairingState,FormData>(createPairing,{}),[copyResult,setCopyResult]=useState('');
 async function copy(){if(!state.code)return;try{await navigator.clipboard.writeText(state.code);setCopyResult('已複製，請在白板的配對頁貼上。');}catch{setCopyResult('無法自動複製，請選取下方配對碼並手動複製。');}}
 return <><form action={action} aria-busy={pending} onSubmit={()=>setCopyResult('')}><input type="hidden" name="classId" value={classId}/><label>白板名稱 <input name="name" maxLength={60} required defaultValue="教室白板" disabled={pending}/></label> <button disabled={pending}>{pending?'建立中…':'建立一次性配對碼'}</button></form>
 {state.error&&<p role="alert">{state.error}</p>}{state.code&&<section aria-label="一次性配對碼"><p>在電子白板開啟<Link href="/display/pair" target="_blank" rel="noopener noreferrer">配對頁（另開分頁）</Link>，貼上以下配對碼。請勿分享給其他人。</p><p style={{fontSize:24,overflowWrap:'anywhere',userSelect:'all'}}>{formatPairingCode(state.code)}</p><button type="button" disabled={pending} onClick={copy}>複製配對碼</button>{copyResult&&<p role="status">{copyResult}</p>}<p>有效至 {taipeiTimestamp(state.expires!)}（台灣時間），只能使用一次。離開此頁後不再顯示。</p></section>}</>;
}
