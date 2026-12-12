import Link from 'next/link';
import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {displayClient,displayCookie} from '../../../lib/display';
export const dynamic='force-dynamic';
import {LearningView,type Snapshot} from './view';
export default async function Learning({searchParams}:{searchParams:Promise<{student?:string;mode?:string;item?:string;error?:string;notice?:string;target?:string}>}){
 if(process.env.PILOT_DISPLAY_LEARNING_ENABLED!=='true')redirect('/display');
 const params=await searchParams,token=(await cookies()).get(displayCookie)?.value;if(!token)redirect('/display/pair');
 const student=params.student&&/^[a-f0-9-]{36}$/i.test(params.student)?params.student:null;
 const [result,catalog]=await Promise.all([displayClient().rpc('get_pilot_display_learning',{device_token:token,selected_student:student}),displayClient().rpc('get_pilot_display_task_catalog',{device_token:token})]);
 if(result.error||catalog.error)return <main style={{padding:32}}><h1>護照與閱讀暫時無法開啟</h1><Link href="/display/learning">重新選擇</Link> · <Link href="/display/pair">白板配對</Link></main>;
 const data={...(result.data as Snapshot),task_catalog:catalog.data};const oldSource=params.item?.split(':');const sourceItem=data.periodic_tasks?.find(t=>oldSource?.[0]==='passport'?t.source_type==='passport'&&t.source_key===oldSource[1]:oldSource?.[0]==='reading'?t.source_type==='reading'&&t.source_key===oldSource[1]:false);const customId=params.item?.startsWith('custom:')&&data.periodic_tasks?.some(t=>t.id===params.item!.slice(7))?params.item.slice(7):sourceItem?.id??data.periodic_tasks?.[0]?.id??null;if(customId&&/^[a-f0-9-]{36}$/i.test(customId)){const extra=await displayClient().rpc('get_pilot_display_periodic_task',{device_token:token,task:customId});if(extra.error)return <p role="alert">檢核資料未能載入，請重新選擇。</p>;data.custom_selected=extra.data;}
 return <LearningView data={data} student={student} requestedMode={params.mode} requestedItem={customId?'custom:'+customId:params.item} message={params.error?'請老師在後台檢核完成。':undefined}/>;
}
