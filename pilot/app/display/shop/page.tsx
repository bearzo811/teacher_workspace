import {ShopView,type ShopSnapshot} from './view';
import Link from 'next/link';
import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {displayClient,displayCookie} from '../../../lib/display';
import {canEnterDisplayShop} from '../../../lib/display-shop-access';
export const dynamic='force-dynamic';
export default async function ShopPage({searchParams}:{searchParams:Promise<{student?:string;error?:string;notice?:string}>}){
 if(process.env.PILOT_DISPLAY_SHOP_ENABLED!=='true')redirect('/display');
 const params=await searchParams,token=(await cookies()).get(displayCookie)?.value;if(!token)redirect('/display/pair');
 const student=params.student&&/^[a-f0-9-]{36}$/i.test(params.student)?params.student:null;
 if(!student)redirect('/display/students');
 const result=await displayClient().rpc('get_pilot_display_shop',{device_token:token,selected_student:student});
 if(result.error)return <main style={{padding:32}}><h1>商店暫時無法開啟</h1><p>請重新選擇學生；若裝置已被撤銷或到期，請老師重新配對。</p><Link href="/display/shop">重新選擇</Link> · <Link href="/display/pair">白板配對</Link></main>;
 const data=result.data as ShopSnapshot;
 if(!canEnterDisplayShop(data,student))redirect(process.env.PILOT_DISPLAY_BACKPACK_ENABLED==='true'?`/display/backpack?student=${student}&notice=shop-unavailable`:'/display/students');
 return <ShopView data={data} student={student} params={params}/>;
}
