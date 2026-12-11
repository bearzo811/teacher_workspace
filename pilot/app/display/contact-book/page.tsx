import {ContactView,type ContactSnapshot} from './view';
import Link from 'next/link';
import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {displayClient,displayCookie} from '../../../lib/display';
export const dynamic='force-dynamic';
export default async function Contact({searchParams}:{searchParams:Promise<{student?:string;notice?:string;error?:string;assignment?:string;task?:string}>}){
 if(process.env.PILOT_DISPLAY_CONTACT_ENABLED!=='true')redirect('/display');
 const params=await searchParams,token=(await cookies()).get(displayCookie)?.value;if(!token)redirect('/display/pair');
 const student=params.student&&/^[a-f0-9-]{36}$/i.test(params.student)?params.student:null;
 const [response,catalog,coverResponse]=await Promise.all([
  displayClient().rpc('get_pilot_display_contact',{device_token:token,selected_student:student}),
  displayClient().rpc('get_pilot_display_task_catalog',{device_token:token}),
  process.env.PILOT_DUTY_SUBSTITUTES_ENABLED==='true'?displayClient().rpc('get_pilot_display_substitutes',{device_token:token}):Promise.resolve(null),
 ]);
 if(response.error||catalog.error)return <main style={{padding:32}}><h1>聯絡簿暫時無法開啟</h1><p>請重新選擇學生，或請老師確認白板授權。</p><Link href="/display/contact-book">重新選擇</Link> · <Link href="/display/pair">白板配對</Link></main>;
 return <ContactView data={{...(response.data as ContactSnapshot),task_catalog:catalog.data}} student={student} params={params} coverResponse={coverResponse}/>;
}
