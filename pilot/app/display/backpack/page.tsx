import {displayText} from '../../../lib/display-settings';
import Link from 'next/link';
import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {randomUUID} from 'node:crypto';
import {displayClient,displayCookie} from '../../../lib/display';
import {backpackPage,rewardStates,type RewardState} from '../../../lib/backpack';
import {Submit} from '../../workspace/submit';
import {requestRewardUse} from './actions';
export const dynamic='force-dynamic';
type Backpack={enabled:boolean;students:{id:string;seat:number;name:string}[];total:number;rewards:{id:string;item_name:string;item_icon:string;description:string;status:RewardState;version:number}[]};
export default async function BackpackPage({searchParams}:{searchParams:Promise<{student?:string;page?:string;error?:string;notice?:string;reward?:string}>}){
 if(process.env.PILOT_DISPLAY_BACKPACK_ENABLED!=='true')redirect('/display');
 const params=await searchParams,token=(await cookies()).get(displayCookie)?.value;if(!token)redirect('/display/pair');
 const page=backpackPage(params.page),student=params.student&&/^[a-f0-9-]{36}$/i.test(params.student)?params.student:null;
 if(!student&&process.env.PILOT_DISPLAY_OVERVIEWS_ENABLED==='true')redirect('/display/students');
 if(page===null)return <main><p>頁碼無效。</p><Link href="/display/backpack">重新選擇</Link></main>;
 const result=await displayClient().rpc('get_pilot_display_backpack',{device_token:token,selected_student:student,target_page:page});
 if(result.error)return <main style={{padding:32}}><h1>背包暫時無法開啟</h1><p>請重新選擇學生，或請老師確認白板授權。</p><Link href="/display/backpack">重新選擇</Link> · <Link href="/display/pair">白板配對</Link></main>;
 const data=result.data as Backpack,selected=data.students.find(s=>s.id===student);
 return <main style={{height:'100%',display:'flex',flexDirection:'column',padding:24,boxSizing:'border-box',background:'#071020',color:'#eef5ff',fontSize:displayText(20),gap:16}}><header style={{flexShrink:0}}><h1>我的背包</h1>{params.notice==='requested'&&data.rewards.some(r=>r.id===params.reward&&r.status==='requested')&&<p role="status" style={{color:'#6ee7b7'}}>已提出使用申請，請等老師確認。</p>}{params.error&&<p role="alert" style={{color:'#fda4af'}}>未能提出申請。請重新整理，確認這份獎品仍可使用。</p>}
 {!data.enabled?<p>本班尚未開啟背包模組。</p>:!selected?<div>{data.students.map(s=><Link key={s.id} href={`/display/backpack?student=${s.id}`} style={{display:'inline-block',padding:16,color:'#a5d8ff'}}>{s.seat} {s.name}</Link>)}</div>:null}

 {selected&&<p>{selected.name} · {data.total} 份可用或待核銷獎品</p>}</header>
 <section aria-label="背包獎品" style={{minHeight:0,overflowY:'auto',flex:1,display:'grid',gridTemplateColumns:'repeat(4,minmax(0,1fr))',alignContent:'start',gap:16}}>{selected&&!data.rewards.length&&<p>本頁沒有獎品。</p>}{data.rewards.filter(r=>r.status==='available'||r.status==='requested').map(r=><article key={r.id} style={{border:'1px solid #475569',borderRadius:12,padding:16,background:'#111e33',overflowWrap:'anywhere'}}><h2 style={{fontSize:displayText(26)}}>{r.item_icon} {r.item_name}</h2><strong>{rewardStates[r.status]}</strong><p style={{whiteSpace:'pre-wrap'}}>{r.description}</p>{r.status==='available'&&<form action={requestRewardUse}><input type="hidden" name="student" value={student!}/><input type="hidden" name="reward" value={r.id}/><input type="hidden" name="request" value={randomUUID()}/><input type="hidden" name="version" value={r.version}/><input type="hidden" name="page" value={page}/><Submit pendingLabel="申請中…" fontSize={displayText(22)}>申請使用</Submit></form>}</article>)}</section>
 <footer style={{flexShrink:0,display:'flex',alignItems:'center',gap:20,justifyContent:'space-between',flexWrap:'wrap'}}>
 {process.env.PILOT_DISPLAY_OVERVIEWS_ENABLED==='true'&&<Link href="/display/students" style={{display:'inline-flex',alignItems:'center',justifyContent:'center',minHeight:52,padding:'0 20px',border:'1px solid #7dd3fc',borderRadius:8,background:'#1e3a5f',color:'#eef5ff',fontWeight:600,textDecoration:'none'}}>← 返回學生資訊</Link>}
 {selected&&<nav aria-label="背包分頁" style={{display:'flex',alignItems:'center',gap:16}}>{page>1&&<Link style={{color:'#a5d8ff',padding:12}} href={`/display/backpack?student=${student}&page=${page-1}`}>上一頁</Link>} 第 {page} 頁 {page*50<data.total&&page<20&&<Link style={{color:'#a5d8ff',padding:12}} href={`/display/backpack?student=${student}&page=${page+1}`}>下一頁</Link>}</nav>}
 </footer>
 </main>;
}
