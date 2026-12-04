import {AutoQueryForm} from '../../auto-query-form';
import Link from 'next/link';
import {redirect} from 'next/navigation';
import {serverClient} from '../../../../lib/supabase';
import {moduleEnabled} from '../../../../lib/modules';
import {historyDay,historyTerm} from '../../../../lib/learning-history';
import type {Term} from '../../../../lib/calendar';
import {ContactHistoryContent} from './view';
export const dynamic='force-dynamic';
export default async function ContactHistory({searchParams}:{searchParams:Promise<{term?:string;day?:string}>}){
 const params=await searchParams,client=await serverClient(),{data:{user},error}=await client.auth.getUser();if(error||!user)redirect('/login');
 const classes=await client.from('pilot_classes').select('id,name,enabled_modules'),room=classes.data?.[0];if(!classes.error&&!room)redirect('/workspace');
 const enabled=!!room&&moduleEnabled(room.enabled_modules,'homework')&&process.env.PILOT_CONTACT_BOOK_ENABLED==='true';
 const terms=room?await client.from('pilot_terms').select('*',{count:'exact'}).eq('class_id',room.id).order('start_date',{ascending:false}).order('id').range(0,99):null;
 const list=(terms?.data??[]) as Term[],selection=historyTerm(list,params.term),term=selection.term,day=term?historyDay(term,params.day):null;
 const selectionError=classes.error||terms?.error||(terms?.count??0)>100;
 const [notes,assignments]=enabled&&!selectionError&&room&&term&&day?await Promise.all([
  client.from('pilot_contact_days').select('notes').eq('class_id',room.id).eq('term_id',term.id).eq('day',day).maybeSingle(),
  client.from('pilot_assignments').select('id,workbook_id,content,due_day,archived,blocks_break,blocks_shop',{count:'exact'}).eq('class_id',room.id).eq('term_id',term.id).eq('contact_day',day).order('id').range(0,49),
 ]):[null,null];
 const items=assignments?.data??[],ids=[...new Set(items.map(a=>a.workbook_id))];
 const books=room&&ids.length?await client.from('pilot_workbooks').select('id,subject,name,archived',{count:'exact'}).eq('class_id',room.id).in('id',ids).range(0,49):null;
 const unavailable=notes?.error||assignments?.error||books?.error||(assignments?.count??0)>50||(books&&books.count!==ids.length);
 return <main style={{maxWidth:1200,margin:'auto',padding:24,lineHeight:1.8}}><Link href="/workspace">← 工作台</Link><h1>歷史學期：聯絡簿</h1><p>{room?.name}</p><p>唯讀查閱，不啟用舊學期，也不修改作業、繳交狀態或獎勵。內容是目前保存的紀錄，並非過去每次修改的版本快照。</p>
 {selectionError?<p role="alert">學期資料無法完整載入，暫不顯示紀錄。</p>:!enabled?<p>請先開啟聯絡簿與作業模組。</p>:<><AutoQueryForm><label>學期 <select name="term" defaultValue={term?.id??''} required><option value="" disabled>請選擇學期</option>{list.map(t=><option key={t.id} value={t.id}>{t.name} · {t.start_date}～{t.end_date}</option>)}</select></label> <label>聯絡簿日期 <input name="day" type="date" defaultValue={day??params.day??''}/></label></AutoQueryForm>
 {selection.invalid?<p role="alert">找不到此班的指定學期，請重新選擇。</p>:!term?<p>尚無學期。</p>:!day?<p role="alert">請輸入有效且介於 {term.start_date}～{term.end_date} 的日期；沒有改查其他日期。</p>:unavailable?<p role="alert">紀錄無法完整載入，暫不顯示內容。</p>:<><h2>{term.name} · {day}</h2><ContactHistoryContent notes={notes?.data?.notes??null} assignments={items} books={books?.data??[]}/></>}
 </>}<p><Link href="/workspace/history/homework">學生歷史作業紀錄</Link> · <Link href="/workspace/history">護照／閱讀歷史紀錄</Link></p></main>;
}
