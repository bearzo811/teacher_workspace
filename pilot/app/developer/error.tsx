'use client';
export default function Error({reset}:{reset:()=>void}){return <main style={{padding:28}}><h1>管理頁暫時無法載入</h1><p role="alert">目前不提供資料操作。請重試，若剛送出重設，先核對紀錄再操作。</p><button onClick={reset}>重試</button></main>;}
