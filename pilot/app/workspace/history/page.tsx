import {AutoQueryForm} from '../auto-query-form';
import Link from 'next/link';
import {redirect} from 'next/navigation';
import {serverClient} from '../../../lib/supabase';
import {moduleEnabled} from '../../../lib/modules';
import type {Term} from '../../../lib/calendar';
import {historyPage,historyPageSize,historyTerm,type PassportHistory,type ReadingHistory} from '../../../lib/learning-history';
import {HistoryMatrices} from './view';
export const dynamic='force-dynamic';
export default async function History({searchParams}:{searchParams:Promise<{term?:string;page?:string}>}){
 const params=await searchParams,client=await serverClient(),{data:{user},error}=await client.auth.getUser();if(error||!user)redirect('/login');
 const classes=await client.from('pilot_classes').select('id,name,enabled_modules'),room=classes.data?.[0];if(!classes.error&&!room)redirect('/workspace');
 const passport=moduleEnabled(room?.enabled_modules,'passport')&&process.env.PILOT_PASSPORTS_ENABLED==='true',reading=moduleEnabled(room?.enabled_modules,'reading')&&process.env.PILOT_READING_ENABLED==='true';
 const terms=room?await client.from('pilot_terms').select('*',{count:'exact'}).eq('class_id',room.id).order('start_date',{ascending:false}).order('id').range(0,99):null;
 const list=(terms?.data??[]) as Term[],selection=historyTerm(list,params.term),term=selection.term,page=historyPage(params.page),enabled=passport||reading;
 const [students,plans]=room&&term&&page&&enabled?await Promise.all([
  client.from('pilot_students').select('id,seat,name,deleted_at',{count:'exact'}).eq('class_id',room.id).order('seat').order('id').range((page-1)*historyPageSize,page*historyPageSize-1),
  passport?client.from('pilot_passports').select('id,name,first_week,last_week,archived',{count:'exact'}).eq('class_id',room.id).eq('term_id',term.id).order('name').order('id').range(0,19):null,
 ]):[null,null];
 const roster=students?.data??[],total=students?.count??0,validPage=page!==null&&(page===1||((page-1)*historyPageSize<total));
 const passportRows:PassportHistory[]=[];let rowsError=false;
 const readingLoading=room&&term&&reading&&roster.length?client.from('pilot_reading_checks').select('student_id,kind,month,status',{count:'exact'}).eq('class_id',room.id).eq('term_id',term.id).in('student_id',roster.map(s=>s.id)).range(0,999):null;
 const loading=(async()=>{for(let offset=0;room&&passport&&roster.length&&offset<(plans?.data?.length??0);offset+=5){
  const batches=await Promise.all((plans?.data??[]).slice(offset,offset+5).map(plan=>client.from('pilot_passport_checks').select('passport_id,student_id,week,completed',{count:'exact'}).eq('class_id',room.id).eq('passport_id',plan.id).in('student_id',roster.map(s=>s.id)).range(0,999)));
  if(batches.some(batch=>batch.error||(batch.count??0)>1000)){rowsError=true;break;}passportRows.push(...batches.flatMap(batch=>batch.data??[]));
 }})();
 const [readingRows]=await Promise.all([readingLoading,loading]);
 const unavailable=classes.error||terms?.error||(terms?.count??0)>100||students?.error||plans?.error||(plans?.count??0)>20||rowsError||readingRows?.error||(readingRows?.count??0)>1000;
 const base=term?`/workspace/history?term=${term.id}`:'/workspace/history';
 return <main style={{maxWidth:1400,margin:'auto',padding:24,lineHeight:1.8}}><Link href="/workspace">← 工作台</Link><h1>歷史學期：護照與閱讀</h1><p>{room?.name}</p>
 {classes.error||terms?.error||(terms?.count??0)>100?<p role="alert">學期清單無法完整載入，暫不顯示紀錄。</p>:<><AutoQueryForm><label>查看學期 <select name="term" defaultValue={term?.id??''} required><option value="" disabled>請選擇學期</option>{list.map(t=><option key={t.id} value={t.id}>{t.name} · {t.start_date}～{t.end_date}{t.active?'（目前啟用）':'（唯讀）'}</option>)}</select></label></AutoQueryForm>
 {!enabled?<p>請先在工作台開啟護照或閱讀模組，才可查看對應紀錄。</p>:selection.invalid?<p role="alert">找不到此班的指定學期，請重新選擇；沒有改顯示其他學期。</p>:!term?<p>尚無學期。</p>:!validPage?<p role="alert">分頁無效，請<Link href={base}>回第一頁</Link>。</p>:unavailable?<p role="alert">紀錄無法完整載入，暫不顯示矩陣，避免將漏載誤判為未登記。</p>:<><h2>{term.name} · {term.start_date}～{term.end_date}</h2><p>目前保存名冊共 {total} 位；第 {page}／{Math.max(1,Math.ceil(total/historyPageSize))} 頁，每頁最多 {historyPageSize} 位。</p><HistoryMatrices term={term} students={roster} plans={plans?.data??[]} passportChecks={passportRows} readingChecks={(readingRows?.data??[]) as ReadingHistory[]} passportEnabled={passport} readingEnabled={reading}/><p>{page!>1&&<Link href={`${base}&page=${page!-1}`}>上一頁</Link>}　{page!*historyPageSize<total&&<Link href={`${base}&page=${page!+1}`}>下一頁</Link>}</p></>}
 <p>關閉中的模組不會在此讀取或顯示。這裡不會啟用舊學期；要修改請前往目前啟用學期的<Link href="/workspace/passports">護照</Link>或<Link href="/workspace/reading">閱讀</Link>頁。</p></>}
 </main>;
}
