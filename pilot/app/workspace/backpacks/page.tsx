import {redirect} from 'next/navigation';
import Link from 'next/link';
import {serverClient} from '../../../lib/supabase';
import {moduleEnabled} from '../../../lib/modules';
import {backpackPage,rewardStates} from '../../../lib/backpack';
import {backpackFilters,type BackpackFilter,type BackpackReward,type BackpackHistory} from '../../../lib/backpack-review';
import LegacyBackpacks from './legacy';
import {BackpackReview} from './review';
import styles from './review.module.css';
export const dynamic='force-dynamic';
type Params={student?:string;state?:string;page?:string;reward?:string;notice?:string;error?:string};
export default async function Backpacks({searchParams}:{searchParams:Promise<Params>}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return LegacyBackpacks({searchParams});
 if(process.env.PILOT_BACKPACK_ENABLED!=='true')redirect('/workspace');
 const params=await searchParams,page=backpackPage(params.page),filter=(params.state??'requested') as BackpackFilter;
 if(page===null||!Object.hasOwn(backpackFilters,filter))return <main className={styles.page}><p role="alert">分頁或狀態無效，請<Link href="/workspace/backpacks">回到背包</Link>。</p></main>;
 const client=await serverClient(),auth=await client.auth.getUser();if(auth.error||!auth.data.user)redirect('/login');
 const rooms=await client.from('pilot_classes').select('id,enabled_modules'),room=rooms.data?.[0];if(!rooms.error&&!room)redirect('/workspace');
 if(rooms.error)return <main className={styles.page}><p role="alert">班級資料暫時無法載入。</p></main>;
 if(!moduleEnabled(room!.enabled_modules,'backpack'))return <main className={styles.page}><p>請先開啟金幣與商店模組。</p></main>;
 const [students,items]=await Promise.all([client.from('pilot_students').select('id,seat,name,deleted_at').eq('class_id',room!.id).order('seat'),client.from('pilot_shop_items').select('id,name,icon').eq('class_id',room!.id).eq('archived',false).order('min_level',{ascending:false}).order('price',{ascending:false}).order('name').order('id').range(0,200)]);
 if(students.error||items.error||(items.data?.length??0)>200)return <main className={styles.page}><p role="alert">學生或商品資料無法完整載入。</p></main>;
 if(params.student&&!students.data?.some(s=>s.id===params.student))return <main className={styles.page}><p role="alert">找不到此班學生。</p><Link href="/workspace/backpacks">回到全班</Link></main>;
 function query(){let q=client.from('pilot_student_rewards').select('id,student_id,item_name,item_icon,description,source,price_paid,status,version,created_at,requested_at,student:pilot_students!inner(seat)',{count:'exact'}).eq('class_id',room!.id);if(params.student)q=q.eq('student_id',params.student);return q;}
 function count(tab:BackpackFilter){let q=client.from('pilot_student_rewards').select('id',{count:'exact',head:true}).eq('class_id',room!.id);if(params.student)q=q.eq('student_id',params.student);return tab==='history'?q.in('status',['redeemed','revoked']):q.eq('status',tab);}
 let q=query();q=filter==='history'?q.in('status',['redeemed','revoked']):q.eq('status',filter);
 if(filter==='available'&&!params.student)q=q.order('student(seat)',{ascending:true}).order('student_id');
 const [result,pending,available,historyCount]=await Promise.all([q.order(filter==='requested'?'requested_at':'created_at',{ascending:filter==='requested'}).order('id').range((page-1)*50,page*50-1),count('requested'),count('available'),count('history')]);
 const total=result.count??0,rows=(result.data??[]) as BackpackReward[];
 if(result.error||pending.error||available.error||historyCount.error||[result,pending,available,historyCount].some(r=>r.count===null)||rows.some(r=>!Object.hasOwn(rewardStates,r.status)))return <main className={styles.page}><p role="alert">背包資料無法完整載入，暫不提供操作。</p></main>;
 if(page>1&&(page-1)*50>=total)return <main className={styles.page}><p role="alert">這一頁已沒有獎品。</p><Link href={`/workspace/backpacks?${new URLSearchParams({state:filter,...(params.student?{student:params.student}:{})})}`}>回到第一頁</Link></main>;
 let selected=null,events:BackpackHistory[]=[];
 if(params.reward){let selectedQuery=client.from('pilot_student_rewards').select('id,item_name,student_id,description').eq('class_id',room!.id).eq('id',params.reward);if(params.student)selectedQuery=selectedQuery.eq('student_id',params.student);const item=await selectedQuery.maybeSingle();if(item.error||!item.data)return <main className={styles.page}><p role="alert">找不到此學生的獎品紀錄。</p><Link href="/workspace/backpacks">回到背包</Link></main>;selected=item.data;const history=await client.from('pilot_reward_history').select('id,action,note,created_at,version').eq('class_id',room!.id).eq('student_id',item.data.student_id).eq('reward_id',item.data.id).order('version',{ascending:false}).limit(50);if(history.error)return <main className={styles.page}><p role="alert">操作紀錄暫時無法載入。</p></main>;events=history.data??[];}
 return <BackpackReview key={`${params.student??''}-${filter}-${page}-${params.reward??''}`} classId={room!.id} students={students.data??[]} items={items.data??[]} records={rows} studentId={params.student} filter={filter} counts={{requested:pending.count!,available:available.count!,history:historyCount.count!}} page={page} total={total} history={events} selectedReward={selected} purchased={process.env.PILOT_PURCHASE_FULFILLMENT_ENABLED==='true'}/>;
}
