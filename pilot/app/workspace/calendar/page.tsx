import {redirect} from 'next/navigation';
import Link from 'next/link';
import {serverClient} from '../../../lib/supabase';
import {taipeiToday,type Term,type DayOverride} from '../../../lib/calendar';
import type {CalendarEvent} from '../../../lib/events';
import {termView} from '../../../lib/term-view';
import LegacyCalendar from './legacy';
import {CalendarReview} from './review';
import styles from './review.module.css';
export const dynamic='force-dynamic';
export default async function Calendar({searchParams}:{searchParams:Promise<{term?:string;month?:string;error?:string;notice?:string}>}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return LegacyCalendar({searchParams});
 if(process.env.PILOT_CALENDAR_ENABLED!=='true')redirect('/workspace');
 const params=await searchParams,client=await serverClient(),auth=await client.auth.getUser();if(auth.error||!auth.data.user)redirect('/login');
 const rooms=await client.from('pilot_classes').select('id,name'),room=rooms.data?.[0];if(!rooms.error&&!room)redirect('/workspace');
 if(rooms.error)return <main className={styles.page}><p role="alert">班級暫時無法載入。</p></main>;
 const guarded=process.env.PILOT_TERM_SWITCH_GUARD_ENABLED==='true',context=guarded?await client.rpc('get_pilot_term_switch_context',{target_class:room!.id}):null;
 const version=typeof context?.data?.version==='string'?context.data.version:undefined,contextTerms=Array.isArray(context?.data?.terms)?context.data.terms:null;
 const result=guarded?{data:contextTerms,error:context?.error??(!contextTerms||!version?{message:'Missing context'}:null),count:contextTerms?.length??0}:await client.from('pilot_terms').select('*',{count:'exact'}).eq('class_id',room!.id).order('start_date',{ascending:false}).order('id').range(0,29);
 const terms=(result.data??[]) as Term[],today=taipeiToday(),selection=termView(terms,params.term,params.month,today),term=selection.term;
 if(result.error||selection.invalid||(result.count??0)>30)return <main className={styles.page}><p role="alert">學期或月份無效，暫不提供修改。</p><Link href="/workspace/calendar">重新選擇</Link></main>;
 const eventsEnabled=process.env.PILOT_EVENTS_ENABLED==='true';
 const [days,events]=await Promise.all([term?client.from('pilot_day_overrides').select('day,is_school_day,note').eq('term_id',term.id).order('day'):null,eventsEnabled?client.from('pilot_calendar_events').select('id,title,day,note,countdown,archived').eq('class_id',room!.id).order('day').order('id').limit(501):null]);
 if(days?.error||events?.error||(events?.data?.length??0)>500)return <main className={styles.page}><p role="alert">行事曆資料無法完整載入，暫不提供修改。</p></main>;
 return <CalendarReview key={`${term?.id??''}-${selection.month}`} classId={room!.id} terms={terms} selectedId={term?.id} month={selection.month!} days={(days?.data??[]) as DayOverride[]} events={(events?.data??[]) as CalendarEvent[]} today={today} eventsEnabled={eventsEnabled} guarded={guarded} termVersion={version}/>;
}
