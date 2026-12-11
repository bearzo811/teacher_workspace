import Link from 'next/link';
import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {displayClient,displayCookie} from '../../../lib/display';
import {LunchView,type Lunch} from './view';
import {LunchMediaSurface} from './media-player';
import {validLunchMedia} from '../../../lib/lunch-media';
export const dynamic='force-dynamic';
export default async function LunchPage({searchParams}:{searchParams:Promise<{notice?:string;student?:string;task?:string;error?:string}>}){
 if(process.env.PILOT_DISPLAY_LUNCH_ENABLED!=='true')redirect('/display');
 const token=(await cookies()).get(displayCookie)?.value;if(!token)redirect('/display/pair');
 const params=await searchParams,[catalog,result,media]=await Promise.all([displayClient().rpc('get_pilot_display_task_catalog',{device_token:token}),displayClient().rpc('get_pilot_display_lunch',{device_token:token}),process.env.PILOT_LUNCH_MEDIA_ENABLED==='true'?displayClient().rpc('get_pilot_display_media',{device_token:token}):Promise.resolve(null)]);
 if(result.error||catalog.error)return <main><p>午餐資料讀取失敗，請確認白板授權。</p><Link href="/display/pair">白板配對</Link></main>;
 const data={...(result.data as Lunch),task_catalog:catalog.data},success=params.notice==='routine'&&data.checks.some(c=>c.student_id===params.student&&c.task_key===params.task&&c.completed);
 const undone=params.notice==='undone'&&data.checks.some(c=>c.student_id===params.student&&c.task_key===params.task&&!c.completed);
 const view=<LunchView key={`${data.day}:${data.students[0]?.id??'empty'}`} data={data} canComplete={process.env.PILOT_DISPLAY_ROUTINES_ENABLED==='true'} canToggle={process.env.PILOT_DISPLAY_LUNCH_TOGGLE_ENABLED==='true'} message={params.error?'未能完成登記，請重試或請老師協助。':success?'已登記完成。':undone?'已取消勾選，相關獎勵已同步調整。':undefined}/>;
 if(media&&(media.error||!validLunchMedia(media.data)))return <div style={{height:'100%',minHeight:0,display:'flex',flexDirection:'column'}}><p role="alert" style={{padding:8,margin:0,color:'#fde68a'}}>影音狀態暫時無法載入。<Link href="/display/lunch">重新載入</Link></p><div style={{flex:1,minHeight:0}}>{view}</div></div>;
 if(media&&!media.error&&validLunchMedia(media.data))return <LunchMediaSurface initial={media.data} fallback={view}/>;
 return view;
}
