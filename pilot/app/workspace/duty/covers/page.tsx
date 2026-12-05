import {RepaymentQueue} from '../repayment-queue';
import {taipeiToday} from '../../../../lib/calendar';
import type {MakeupReview} from '../../../../lib/duty-reviews';
import {redirect} from 'next/navigation';
import {serverClient} from '../../../../lib/supabase';
import LegacyCovers from './legacy';
import {CoverReviewList} from './review';
import {DutyNavigation} from '../navigation';
import {AutomationSwitch} from '../automation-switch';
import type {CoverReview} from '../../../../lib/duty-reviews';
import styles from '../management.module.css';
export const dynamic='force-dynamic';
export default async function Covers({searchParams}:{searchParams:Promise<{notice?:string;error?:string}>}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return LegacyCovers({searchParams});
 if(process.env.PILOT_DUTY_SUBSTITUTES_ENABLED!=='true')redirect('/workspace/duty');
 const params=await searchParams,client=await serverClient(),{data:{user},error}=await client.auth.getUser();if(error||!user)redirect('/login');
 const rooms=await client.from('pilot_classes').select('id,name,enabled_modules'),room=rooms.data?.[0];
 if(!rooms.error&&!room)redirect('/workspace');
 const automation=room&&process.env.PILOT_DUTY_AUTOMATION_ENABLED==='true'?await client.from('pilot_duty_automation').select('enabled').eq('class_id',room.id).maybeSingle():null;
 const sync=automation?.data?.enabled?await client.rpc('run_pilot_duty_automation',{target_class:room!.id}):null;
 const query=room?client.from('pilot_duty_covers').select('*').eq('class_id',room.id).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(100):null;
 const [covers,students,pending]=await Promise.all([
  query,
  room?client.from('pilot_students').select('id,name,seat,deleted_at').eq('class_id',room.id):null,
  room?client.from('pilot_duty_covers').select('*').eq('class_id',room.id).eq('status','claimed').order('created_at').limit(100):null,
 ]);
 const makeups=room&&process.env.PILOT_DUTY_MAKEUPS_ENABLED==='true'?await client.rpc('list_pilot_duty_makeups',{target_class:room.id}):null;
 const reserved=room&&automation?.data?.enabled?await client.from('pilot_duty_covers').select('repayment_makeup_id,day').eq('class_id',room.id).eq('source','repayment').eq('status','claimed'):null;
 const queue=((makeups?.data??[]) as MakeupReview[]).map(row=>({...row,auto_day:reserved?.data?.find(c=>c.repayment_makeup_id===row.id)?.day??null}));
 const unavailable=makeups?.error||reserved?.error||automation?.error||sync?.error||rooms.error||covers?.error||students?.error||pending?.error;
 const records=[...new Map([...(pending?.data??[]),...(covers?.data??[])].map(c=>[c.id,c])).values()];
 const names=new Map((students?.data??[]).map(s=>[s.id,`${s.seat} 號 ${s.name}${s.deleted_at?'（已停用）':''}`]));
 const links=room&&records.length?await client.from('pilot_duty_cover_jobs').select('cover_id,assignment:pilot_duty_assignments(job_name)').eq('class_id',room.id).in('cover_id',records.map(c=>c.id)):null;
 const linkedJobs=(links?.data??[]) as unknown as {cover_id:string;assignment:{job_name:string}|null}[];
 const rows:CoverReview[]=records.map(c=>({id:c.id,version:c.version,day:c.day,status:c.status,helper:names.get(c.helper_student_id)??'學生',absent:names.get(c.absent_student_id)??'學生',coins:c.coins,source:c.source??'volunteer',jobs:linkedJobs.filter(j=>j.cover_id===c.id).flatMap(j=>j.assignment?.job_name?[j.assignment.job_name]:[])}));
 return <main className={styles.page}><h1>自動代班</h1><DutyNavigation current="covers" makeups={process.env.PILOT_DUTY_MAKEUPS_ENABLED==='true'}/>{params.notice&&<p role="status">已儲存。</p>}{params.error&&<p role="alert" className={styles.error}>未能儲存，請核對最新紀錄。</p>}{unavailable||links?.error?<p role="alert">代班資料暫時無法載入。</p>:<>{room&&process.env.PILOT_DUTY_AUTOMATION_ENABLED==='true'&&<AutomationSwitch classId={room.id} enabled={!!automation?.data?.enabled}/>}{!automation?.data?.enabled&&<p className={styles.secondary}>自動代班尚未啟用，暫不自動結算。</p>}<section><h2>今天代班</h2><CoverReviewList today={taipeiToday()} classId={room!.id} records={rows} automatic/></section>{makeups&&<RepaymentQueue records={queue}/>}{queue.length>=200&&<p className={styles.secondary}>佇列最多顯示 200 筆。</p>}{(pending?.data?.length??0)>=100&&<p className={styles.secondary}>待處理已達 100 筆，處理後請重新整理。</p>}</>}</main>;
}
