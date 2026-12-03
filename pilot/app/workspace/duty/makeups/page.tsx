import {redirect} from 'next/navigation';
import {serverClient} from '../../../../lib/supabase';
import LegacyMakeups from './legacy';
import {MakeupReviewList} from './review';
import {DutyNavigation} from '../navigation';
import type {MakeupReview,MakeupSlot} from '../../../../lib/duty-reviews';
import styles from '../management.module.css';
import {validAttendanceDay} from '../../../../lib/attendance';
import {taipeiToday} from '../../../../lib/calendar';
export const dynamic='force-dynamic';
export default async function Makeups({searchParams}:{searchParams:Promise<{error?:string;notice?:string;month?:string}>}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return LegacyMakeups({searchParams});
 if(process.env.PILOT_DUTY_MAKEUPS_ENABLED!=='true')redirect('/workspace/duty');
 const params=await searchParams,client=await serverClient(),{data:{user},error}=await client.auth.getUser();if(error||!user)redirect('/login');
 const rooms=await client.from('pilot_classes').select('id,name').limit(1),room=rooms.data?.[0];if(!rooms.error&&!room)redirect('/workspace');
 const invalid=params.month!==undefined&&!validAttendanceDay(`${params.month}-01`),today=taipeiToday(),month=/^\d{4}-(0[1-9]|1[0-2])$/.test(params.month??'')?params.month!:today.slice(0,7);
 const automation=room&&process.env.PILOT_DUTY_AUTOMATION_ENABLED==='true'?await client.from('pilot_duty_automation').select('enabled').eq('class_id',room.id).maybeSingle():null;
 const sync=automation?.data?.enabled?await client.rpc('run_pilot_duty_automation',{target_class:room!.id}):null;
 const [result,terms]=await Promise.all([room?client.rpc('list_pilot_duty_makeups',{target_class:room.id}):null,room?client.from('pilot_terms').select('id').eq('class_id',room.id).eq('active',true).limit(1):null]);
 const term=terms?.data?.[0],schedule=room&&term&&!invalid&&!automation?.data?.enabled?await client.rpc('get_pilot_duty_month',{target_class:room.id,target_term:term.id,target_month:month+'-01'}):null;
 const unavailable=invalid||automation?.error||sync?.error||rooms.error||result?.error||terms?.error||schedule?.error,records=(result?.data??[]) as MakeupReview[],slots=(schedule?.data?.assignments??[]) as MakeupSlot[];
 const reserved=room&&automation?.data?.enabled?await client.from('pilot_duty_covers').select('repayment_makeup_id,day').eq('class_id',room.id).eq('source','repayment').eq('status','claimed'):null;
 const rows=records.map(record=>({...record,auto_day:reserved?.data?.find(c=>c.repayment_makeup_id===record.id)?.day??null}));
 return <main className={styles.page}><h1>補值日</h1><DutyNavigation current="makeups" covers={process.env.PILOT_DUTY_SUBSTITUTES_ENABLED==='true'}/>{params.notice&&<p role="status">已儲存。</p>}{params.error&&<p role="alert" className={styles.error}>未能儲存，請核對最新紀錄。</p>}{!automation?.data?.enabled&&<form method="get" className={styles.toolbar}><label>月份 <input name="month" type="month" defaultValue={month} required min="2000-01" max="2100-12"/></label><button>查看</button></form>}{unavailable||reserved?.error?<p role="alert">資料或月份無效，暫不提供操作。</p>:<><MakeupReviewList classId={room!.id} records={rows} slots={slots} termId={term?.id} today={today} automatic={!!automation?.data?.enabled}/>{records.length>=200&&<p className={styles.secondary}>已顯示 200 筆，處理後請重新整理。</p>}</>}</main>;
}
