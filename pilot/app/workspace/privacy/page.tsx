import Link from 'next/link';
import {randomUUID} from 'node:crypto';
import {redirect} from 'next/navigation';
import {serverClient} from '../../../lib/supabase';
import {Submit} from '../submit';
import {manageErasure} from './actions';
import {taipeiTimestamp} from '../../../lib/time';
type Pending={id:string;requested_at:string;purge_after:string};
type State={account_pending:Pending|null;classes:(Pending&{class_id:string;name:string})[]};
export const dynamic='force-dynamic';
export default async function Privacy({searchParams}:{searchParams:Promise<{error?:string;notice?:string}>}){
 if(process.env.PILOT_DATA_LIFECYCLE_ENABLED!=='true')redirect('/workspace');
 const params=await searchParams,client=await serverClient(),{data:{user},error}=await client.auth.getUser();if(error||!user)redirect('/login');
 const [result,rooms]=await Promise.all([client.rpc('get_pilot_erasure_state'),client.from('pilot_classes').select('id,name')]);
 const state=result.data as State|null;
 const paused=state&&!state.account_pending?await client.rpc('list_pilot_paused_classes'):null;
 const deleting=new Set((state?.classes??[]).map(c=>c.class_id));
 const availableRooms=[...(rooms.data??[]),...((paused?.data??[]) as {id:string;name:string}[])].filter(c=>!deleting.has(c.id));
 const unavailable=result.error||rooms.error||paused?.error||!state;
 const restore=(pending:Pending)=><form action={manageErasure}><input type="hidden" name="action" value="restore"/><input type="hidden" name="target" value={pending.id}/><input type="hidden" name="request" value={randomUUID()}/><p><label><input type="checkbox" name="confirm" value="yes" required/>我要取消刪除，保留資料</label></p><Submit>取消刪除</Submit></form>;
 const requestFields=(mode:'class'|'account',room?:{id:string;name:string})=><form action={manageErasure}><input type="hidden" name="action" value={mode}/><input type="hidden" name="class" value={room?.id??''}/><input type="hidden" name="request" value={randomUUID()}/><p><label>刪除原因 <input name="note" required maxLength={200}/></label></p><p><label>輸入「{mode==='class'?'刪除班級':'刪除帳號'}」確認 <input name="confirmation" required autoComplete="off"/></label></p><p><label><input type="checkbox" name="confirm" value="yes" required/>我了解會立即停止使用，30 天內可取消，期滿後資料將永久清除</label></p><Submit>{mode==='class'?'申請刪除這個班級':'申請刪除帳號與所有班級'}</Submit></form>;
 return <main style={{maxWidth:950,margin:'auto',padding:24,lineHeight:1.8}}><Link href="/workspace">← 工作台</Link><h1>資料與帳號刪除</h1><p>只想暫時停用，請使用<Link href="/workspace/class-state">班級暫停與復原</Link>；暫停不會排程清除。</p><p>申請刪除後立即關閉白板、商店、獎勵與扣點；從申請時間起保留 30 天供取消，期滿後由私有排程永久清除。帳號刪除包含所有班級及本產品的登入資料，不會刪除你的 Google 帳號。</p><p>既有加密備份依各自建立時間保留至少 30 個完整日後到期；不會為已刪除班級建立新備份，仍無公開下載或線上還原入口。請先下載你需要保留的<Link href="/workspace/exports">班級資料檔</Link>。</p>
 {params.notice&&<p role="status">處理已儲存，請查看下方狀態。復原不會自動開啟商店、獎勵或舊白板授權。</p>}{params.error&&<p role="alert">未能處理；請確認文字、勾選、30 天期限，以及是否有另一個使用中班級。</p>}
 {unavailable?<p role="alert">刪除狀態未能完整讀取，暫不提供操作。</p>:<>{state.account_pending?<section><h2>帳號已申請刪除</h2><p>最晚取消時間：{taipeiTimestamp(state.account_pending.purge_after)}（台灣時間）。復原帳號後，班級仍保持暫停，須另外復原。</p>{Date.now()<Date.parse(state.account_pending.purge_after)?restore(state.account_pending):<p>取消期限已過，等待清除。</p>}</section>:<><section><h2>班級刪除</h2>{availableRooms.map(room=><details key={room.id}><summary>刪除 {room.name}</summary>{requestFields('class',room)}</details>)}{!availableRooms.length&&<p>目前沒有可申請刪除的班級。</p>}</section><section><h2>帳號刪除</h2><details><summary>刪除本產品帳號及所有班級</summary>{requestFields('account')}</details></section></>}
 {state.classes.length>0&&<section><h2>待刪除班級</h2>{state.classes.map(room=><article key={room.id}><h3>{room.name}</h3><p>最晚取消時間：{taipeiTimestamp(room.purge_after)}（台灣時間）</p>{state.account_pending?<p>請先取消帳號刪除，再處理此班級。</p>:Date.now()<Date.parse(room.purge_after)?restore(room):<p>取消期限已過，等待清除。</p>}</article>)}</section>}</>}
 </main>;
}
