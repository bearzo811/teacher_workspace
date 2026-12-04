import {AutoQueryForm} from '../../auto-query-form';
import Link from 'next/link';
import {redirect} from 'next/navigation';
import {serverClient} from '../../../../lib/supabase';
import {taipeiToday} from '../../../../lib/calendar';
import {attendanceMonth} from '../../../../lib/attendance-history';
import {historyPage,historyPageSize} from '../../../../lib/learning-history';
import {AttendanceHistoryMatrix} from './view';
export const dynamic='force-dynamic';
export default async function AttendanceHistory({searchParams}:{searchParams:Promise<{month?:string;page?:string}>}){
 if(process.env.PILOT_ATTENDANCE_ENABLED!=='true')redirect('/workspace');
 const params=await searchParams,client=await serverClient(),{data:{user},error}=await client.auth.getUser();if(error||!user)redirect('/login');
 const classes=await client.from('pilot_classes').select('id,name'),room=classes.data?.[0];if(!classes.error&&!room)redirect('/workspace');
 const month=attendanceMonth(params.month,taipeiToday()),page=historyPage(params.page);
 const students=room&&!classes.error&&month&&page?await client.from('pilot_students').select('id,seat,name,deleted_at',{count:'exact'}).eq('class_id',room.id).order('seat').order('id').range((page-1)*historyPageSize,page*historyPageSize-1):null;
 const roster=students?.data??[],total=students?.count??0;
 const attendance=room&&month&&!students?.error&&roster.length?await client.from('pilot_attendance').select('student_id,day,absent',{count:'exact'}).eq('class_id',room.id).in('student_id',roster.map(s=>s.id)).gte('day',month.first).lte('day',month.last).range(0,999):null;
 const unavailable=classes.error||students?.error||attendance?.error||(attendance?.count??0)>historyPageSize*(month?.days.length??0);
 const validPage=page!==null&&(page===1||(page-1)*historyPageSize<total),base=`/workspace/history/attendance?month=${month?.month??''}`;
 return <main style={{maxWidth:1400,margin:'auto',padding:24,lineHeight:1.8}}><Link href="/workspace">← 工作台</Link><h1>歷史出缺席：每月查閱</h1><p>{room?.name}</p><p>出缺席獨立管理，不與學期或日常任務掛鉤。這裡列出整月日期，包含返校日、放假與學期外日期。</p><p>「未登記」不表示已確認出席，也不表示請假；不據此計算出席率。姓名、座號與移除標記使用目前保存的名冊，並非當時名冊快照。</p><AutoQueryForm><label>月份 <input name="month" type="month" min="2000-01" max="2100-12" required defaultValue={month?.month??params.month??''}/></label></AutoQueryForm>
 {!month?<p role="alert">請選擇 2000 年 1 月至 2100 年 12 月的有效月份；沒有改查其他月份。</p>:!validPage?<p role="alert">分頁無效，請<Link href={base}>回第一頁</Link>。</p>:unavailable?<p role="alert">出缺席無法完整載入，暫不顯示矩陣，避免誤判。</p>:<><h2>{month.month}</h2><p>目前保存名冊 {total} 位（含已移除），第 {page}／{Math.max(1,Math.ceil(total/historyPageSize))} 頁，每頁最多 {historyPageSize} 位。</p><AttendanceHistoryMatrix days={month.days} students={roster} records={attendance?.data??[]}/><p>{page!>1&&<Link href={`${base}&page=${page!-1}`}>上一頁</Link>}　{page!*historyPageSize<total&&<Link href={`${base}&page=${page!+1}`}>下一頁</Link>}</p></>}
 <p>這裡只查看目前保存的出缺席值，不是歷次修改紀錄。不變更請假、代班、任務或金幣。<Link href="/workspace/attendance">返回出缺席登記</Link></p></main>;
}
