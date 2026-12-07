import Link from 'next/link';
import {developerClient} from '../../lib/developer.server';
import {adminPage,type DeveloperAccount,type DeveloperEvent} from '../../lib/developer';
import {DeveloperView} from './view';
import styles from './style.module.css';
export const dynamic='force-dynamic';
export default async function Developer({searchParams}:{searchParams:Promise<{q?:string;page?:string}>}){
 const client=await developerClient(),params=await searchParams,q=(params.q??'').slice(0,200),page=adminPage(params.page);
 const [accounts,events]=await Promise.all([client.rpc('list_pilot_developer_accounts',{search_text:q,page_number:page}),client.rpc('list_pilot_developer_events')]);
 return <main className={styles.page}><header><div><p className={styles.eyebrow}>僅限開發者</p><h1>帳號與班級管理</h1></div><Link href="/workspace">回老師工作台</Link></header>{accounts.error||events.error?<section role="alert"><h2>管理資料暫時無法載入</h2><p>未提供任何重置操作，請稍後重新整理。</p><Link href="/developer">重新載入</Link></section>:<><form className={styles.search}><label>帳號或班名<input name="q" maxLength={200} defaultValue={q}/></label><button>搜尋</button>{q&&<Link href="/developer">清除</Link>}</form><DeveloperView accounts={(accounts.data?.accounts??[]) as DeveloperAccount[]} events={(events.data??[]) as DeveloperEvent[]}/><nav className={styles.paging} aria-label="帳號分頁">{page>1&&<Link href={`/developer?q=${encodeURIComponent(q)}&page=${page-1}`}>上一頁</Link>}<span>第 {page} 頁 · 共 {accounts.data?.total??0} 個帳號</span>{page*25<(accounts.data?.total??0)&&<Link href={`/developer?q=${encodeURIComponent(q)}&page=${page+1}`}>下一頁</Link>}</nav></>}</main>;
}
