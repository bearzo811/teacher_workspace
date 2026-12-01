import {ClassStateView,type Paused} from './view';
import {redirect} from 'next/navigation';
import {serverClient} from '../../../lib/supabase';
export const dynamic='force-dynamic';
export default async function ClassState({searchParams}:{searchParams:Promise<{error?:string;notice?:string}>}){
 if(process.env.PILOT_CLASS_PAUSE_ENABLED!=='true')redirect('/workspace');
 const params=await searchParams,client=await serverClient(),{data:{user},error}=await client.auth.getUser();if(error||!user)redirect('/login');
 const [active,paused]=await Promise.all([client.from('pilot_classes').select('id,name').is('deleted_at',null),client.rpc('list_pilot_paused_classes')]);
 const lifecycle=process.env.PILOT_DATA_LIFECYCLE_ENABLED==='true'?await client.rpc('get_pilot_erasure_state'):null;
 const erased=new Set((lifecycle?.data?.classes??[]).map((item:{class_id:string})=>item.class_id));
 const room=active.data?.[0],records=((paused.data??[]) as Paused[]).filter(record=>!erased.has(record.id)),unavailable=active.error||paused.error||lifecycle?.error;
 return <>{process.env.PILOT_DATA_LIFECYCLE_ENABLED==='true'&&<p style={{padding:24}}><a href="/workspace/privacy">待刪除班級請到資料與帳號刪除頁取消（30 天內） →</a></p>}<ClassStateView room={room} records={records} unavailable={Boolean(unavailable)} params={params}/></>;
}
