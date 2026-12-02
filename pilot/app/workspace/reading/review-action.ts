'use server';
import {revalidatePath} from 'next/cache';
import {serverClient} from '../../../lib/supabase';
import {validDate} from '../../../lib/calendar';
import {readingKinds,validReadingStatus} from '../../../lib/reading';
export type ReadingResult={ok:boolean;message:string};
export async function saveReadingInline(form:FormData):Promise<ReadingResult>{
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true'||process.env.PILOT_READING_ENABLED!=='true')return {ok:false,message:'閱讀檢核目前未開放，請重新整理確認。'};
 const get=(key:string)=>String(form.get(key)??'');
 if(!['classId','termId','studentId'].every(key=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(get(key)))||!validDate(get('month'))||!get('month').endsWith('-01')||!readingKinds.some(kind=>kind.id===get('kind'))||!validReadingStatus(get('status')))return {ok:false,message:'資料不完整，未儲存。'};
 try{
  const client=await serverClient(true),auth=await client.auth.getUser();
  if(auth.error||!auth.data.user||auth.data.user.app_metadata.provider!=='google')return {ok:false,message:'請另開分頁重新登入，這裡的狀態仍保留。'};
  const result=await client.rpc('set_pilot_reading_check',{target_class:get('classId'),target_term:get('termId'),target_student:get('studentId'),reading_kind:get('kind'),target_month:get('month'),reading_status:get('status')});
  if(result.error)return {ok:false,message:'尚未確認儲存結果，請先核對最新紀錄再重試。'};
  revalidatePath('/workspace/reading');revalidatePath('/workspace/newspaper');revalidatePath('/workspace/debts');revalidatePath('/workspace/today');
  return {ok:true,message:'已儲存。'};
 }catch{return {ok:false,message:'未收到儲存結果，請先核對最新紀錄再重試。'};}
}
