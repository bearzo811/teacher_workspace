"use client";
import Link from 'next/link';
import {needsDeploymentRefresh} from '../../lib/action-recovery';
export default function ErrorPage({error,reset}:{error:Error;reset:()=>void}){const updated=needsDeploymentRefresh(error);return <main style={{maxWidth:800,margin:'auto',padding:24,lineHeight:1.8}}><h1>{updated?'網站已更新，請重新載入':'這個頁面暫時無法載入'}</h1><p role="alert">{updated?'此頁仍使用較早版本。重新載入後，請先核對最後紀錄，再重新操作；系統不會自動重送。':'班級資料沒有完整載入。請重試；若剛送出操作，重新載入後先核對最後紀錄。'}</p><button type="button" onClick={()=>updated?window.location.reload():reset()} style={{padding:'12px 24px',fontSize:18}}>重新載入這個頁面</button><p><Link href="/workspace">返回工作台</Link> · <Link href="/guide">查看操作導覽</Link></p></main>;}
