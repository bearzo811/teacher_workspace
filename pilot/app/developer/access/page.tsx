import Link from 'next/link';
import {serverClient} from '../../../lib/supabase';
import {developerAccessMessage,type DeveloperAccessState} from '../../../lib/developer-access';
import {redirect} from 'next/navigation';
import {developerGoogleLogin} from './actions';
import styles from '../style.module.css';
import {Submit} from '../../workspace/submit';
export const dynamic='force-dynamic';
export default async function DeveloperAccess({searchParams}:{searchParams:Promise<{error?:string}>}){
 let state:DeveloperAccessState='disabled';const params=await searchParams;
 if(process.env.PILOT_DEVELOPER_CONSOLE_ENABLED==='true'){
  const client=await serverClient(),auth=await client.auth.getUser();
  if(!auth.data.user)state=auth.error&&auth.error.name!=='AuthSessionMissingError'?'unavailable':'signed-out';
  else{
   const access=await client.rpc('is_pilot_developer');
   if(!access.error&&access.data===true)redirect('/developer');
   state=access.error?'unavailable':'denied';
  }
 }
 const message=developerAccessMessage(state);
 return <main className={styles.page}><header><h1>{message.title}</h1></header><p>{message.detail}</p>{params.error&&<p role="alert" className={styles.error}>Google 登入尚未完成，請重新選擇帳號。</p>}<div className={styles.actions}>{state!=='disabled'&&<form action={developerGoogleLogin}><Submit className={styles.primary} pendingLabel="正在開啟 Google…">{state==='denied'?'選擇其他 Google 帳號':'使用 Google 帳號登入'}</Submit></form>}{state==='unavailable'&&<a href="/developer">重新整理</a>}<Link href="/workspace">回老師工作台</Link></div></main>;
}
