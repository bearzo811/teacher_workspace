import {AutoQueryForm} from '../../auto-query-form';
import Link from 'next/link';
import {redirect} from 'next/navigation';
import {serverClient} from '../../../../lib/supabase';
import {moduleEnabled} from '../../../../lib/modules';
import {taipeiToday} from '../../../../lib/calendar';
import {attendanceMonth} from '../../../../lib/attendance-history';
import {RoutineHistoryTable} from './view';
export const dynamic='force-dynamic';
export default async function RoutineHistory({searchParams}:{searchParams:Promise<{month?:string;student?:string}>}){
 const params=await searchParams,client=await serverClient(),{data:{user},error}=await client.auth.getUser();if(error||!user)redirect('/login');
 const classes=await client.from('pilot_classes').select('id,name,enabled_modules'),room=classes.data?.[0];if(!classes.error&&!room)redirect('/workspace');
 const enabled=!!room&&moduleEnabled(room.enabled_modules,'routines'),regularEnabled=enabled&&process.env.PILOT_ROUTINES_ENABLED==='true',returnEnabled=enabled&&process.env.PILOT_RETURN_DAYS_ENABLED==='true',available=regularEnabled||returnEnabled;
 const month=attendanceMonth(params.month,taipeiToday());
 const students=room&&available&&!classes.error?await client.from('pilot_students').select('id,seat,name,deleted_at',{count:'exact'}).eq('class_id',room.id).order('seat').order('id').range(0,999):null;
 const roster=students?.data??[],student=roster.find(s=>s.id===params.student),selectionError=classes.error||students?.error||(students?.count??0)>1000;
 const [regular,returns]=room&&month&&student&&!selectionError?await Promise.all([
  regularEnabled?client.from('pilot_routine_checks').select('day,term_id,task_key,completed',{count:'exact'}).eq('class_id',room.id).eq('student_id',student.id).gte('day',month.first).lte('day',month.last).range(0,999):null,
  returnEnabled?client.from('pilot_return_checks').select('day,task_key,completed',{count:'exact'}).eq('class_id',room.id).eq('student_id',student.id).gte('day',month.first).lte('day',month.last).range(0,999):null,
 ]):[null,null];
 const termIds=[...new Set((regular?.data??[]).map(r=>r.term_id))],dayIds=[...new Set((returns?.data??[]).map(r=>r.day))];
 const [terms,days]=room?await Promise.all([
  termIds.length?client.from('pilot_terms').select('id,name',{count:'exact'}).eq('class_id',room.id).in('id',termIds).range(0,999):null,
  dayIds.length?client.from('pilot_return_days').select('day,label,enabled',{count:'exact'}).eq('class_id',room.id).in('day',dayIds).range(0,999):null,
 ]):[null,null];
 const unavailable=regular?.error||returns?.error||terms?.error||days?.error||(regular?.count??0)>1000||(returns?.count??0)>62||(terms&&terms.count!==termIds.length)||(days&&days.count!==dayIds.length);
 return <main style={{maxWidth:1200,margin:'auto',padding:24,lineHeight:1.8}}><Link href="/workspace">← 工作台</Link><h1>歷史任務：依學生查閱</h1><p>{room?.name}</p><p>唯讀查看這個月份已保存的一般／返校日任務，包含已移除學生與目前關閉的返校日。一般任務另列學期，重疊日期不合併。</p><p>沒有紀錄不推定未完成；不計完成率，不重新判斷出缺席，也不發扣金幣。姓名、座號、學期名稱與返校日設定使用目前保存值，並非歷次修改快照。</p>
 {selectionError?<p role="alert">名冊無法完整載入，暫不顯示紀錄。</p>:!available?<p>請先開啟每日任務模組。</p>:<><AutoQueryForm><label>月份 <input type="month" name="month" defaultValue={month?.month??params.month??''} min="2000-01" max="2100-12" required/></label> <label>學生 <select name="student" required defaultValue={student?.id??''}><option value="" disabled>請選擇學生</option>{roster.map(s=><option key={s.id} value={s.id}>{s.seat} {s.name}{s.deleted_at?'（已移除）':''}</option>)}</select></label></AutoQueryForm>
 {!month?<p role="alert">月份無效，請重新選擇；沒有改查其他月份。</p>:params.student!==undefined&&!student?<p role="alert">找不到此班的指定學生，請重新選擇。</p>:!student?<p>請選擇學生。</p>:unavailable?<p role="alert">任務紀錄無法完整載入，暫不顯示表格。</p>:<><h2>{student.seat} {student.name} · {month.month}</h2><RoutineHistoryTable regular={regular?.data??[]} returns={returns?.data??[]} terms={terms?.data??[]} returnDays={days?.data??[]}/></>}
 {(!regularEnabled||!returnEnabled)&&<p>未開啟的任務功能不會在此讀取或顯示紀錄。</p>}</>}
 <p><Link href="/workspace/history/attendance">出缺席另行查閱</Link> · <Link href="/workspace/routines">返回每日任務</Link></p></main>;
}
