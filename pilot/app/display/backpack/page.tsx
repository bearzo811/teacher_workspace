import {BackpackView,type Backpack} from './view';
import Link from 'next/link';
import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {displayClient,displayCookie} from '../../../lib/display';
import {canEnterDisplayShop} from '../../../lib/display-shop-access';
import {backpackPage} from '../../../lib/backpack';
export const dynamic='force-dynamic';

export default async function BackpackPage({searchParams}:{searchParams:Promise<{student?:string;page?:string;error?:string;notice?:string;reward?:string}>}){
 if(process.env.PILOT_DISPLAY_BACKPACK_ENABLED!=='true')redirect('/display');
 const params=await searchParams,token=(await cookies()).get(displayCookie)?.value;if(!token)redirect('/display/pair');
 const page=backpackPage(params.page),student=params.student&&/^[a-f0-9-]{36}$/i.test(params.student)?params.student:null;
 if(!student&&process.env.PILOT_DISPLAY_OVERVIEWS_ENABLED==='true')redirect('/display/students');
 if(page===null)return <main><p>頁碼無效。</p><Link href="/display/backpack">重新選擇</Link></main>;
 const result=await displayClient().rpc('get_pilot_display_backpack',{device_token:token,selected_student:student,target_page:page});
 if(result.error)return <main style={{padding:32}}><h1>背包暫時無法開啟</h1><p>請重新選擇學生，或請老師確認白板授權。</p><Link href="/display/backpack">重新選擇</Link> · <Link href="/display/pair">白板配對</Link></main>;
 const data=result.data as Backpack;
 let canShop=false;
 if(student&&process.env.PILOT_DISPLAY_SHOP_ENABLED==='true'){
  const shop=await displayClient().rpc('get_pilot_display_shop',{device_token:token,selected_student:student});
  canShop=!shop.error&&canEnterDisplayShop(shop.data,student);
 }
 return <BackpackView canShop={canShop} data={data} student={student} page={page} params={params}/>;
}
