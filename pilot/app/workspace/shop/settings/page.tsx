import {redirect} from 'next/navigation';
import Link from 'next/link';
import {serverClient} from '../../../../lib/supabase';
import type {ShopEligibility} from '../../../../lib/shop-settings-review';
import LegacySettings from './legacy';
import {ShopSettingsReview} from './review';
import styles from './review.module.css';
export const dynamic='force-dynamic';
export default async function Settings({searchParams}:{searchParams:Promise<{student?:string;error?:string;notice?:string}>}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return LegacySettings({searchParams});
 if(process.env.PILOT_PURCHASE_ENGINE_ENABLED!=='true')redirect('/workspace/shop');
 const params=await searchParams,client=await serverClient(),auth=await client.auth.getUser();if(auth.error||!auth.data.user)redirect('/login');
 const rooms=await client.from('pilot_classes').select('id,enabled_modules'),room=rooms.data?.[0];if(!rooms.error&&!room)redirect('/workspace');if(room&&!room.enabled_modules.includes('rewards'))redirect('/workspace');
 const [settings,students,rules]=room?await Promise.all([client.from('pilot_shop_settings').select('is_open,version').eq('class_id',room.id).maybeSingle(),client.from('pilot_students').select('id,seat,name').eq('class_id',room.id).is('deleted_at',null).order('seat'),client.from('pilot_reward_rules').select('version').eq('class_id',room.id).maybeSingle()]):[null,null,null];
 const selected=params.student?students?.data?.find(row=>row.id===params.student):students?.data?.[0];
 if(params.student&&!selected)return <main className={styles.page}><p role="alert">找不到此班學生。</p><Link href="/workspace/shop/settings">重新選擇</Link></main>;
 const eligibility=room&&selected?await client.rpc('get_pilot_shop_eligibility',{target_class:room.id,target_student:selected.id}):null;
 if(rooms.error||settings?.error||students?.error||rules?.error||eligibility?.error)return <main className={styles.page}><p role="alert">商店設定無法完整載入，暫不提供操作。</p></main>;
 return <ShopSettingsReview key={selected?.id??'empty'} classId={room!.id} initialOpen={!!settings?.data?.is_open} initialVersion={settings?.data?.version??0} rulesConfirmed={!!rules?.data} students={students?.data??[]} studentId={selected?.id} eligibility={(eligibility?.data??null) as ShopEligibility|null} displayEnabled={process.env.PILOT_DISPLAY_SHOP_ENABLED==='true'}/>;
}
