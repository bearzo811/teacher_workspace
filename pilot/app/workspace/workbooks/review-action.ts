'use server';
import {revalidatePath} from 'next/cache';
import {serverClient} from '../../../lib/supabase';
export type WorkbookRow={id:string;subject:string;name:string;archived:boolean};
export type WorkbookResult={ok:boolean;message:string;book?:WorkbookRow;uncertain?:boolean};
export async function saveWorkbookReview(form:FormData):Promise<WorkbookResult>{
 const get=(key:string)=>String(form.get(key)??''),id=get('workbookId'),mode=get('mode'),uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
 if(process.env.PILOT_WORKBOOKS_ENABLED!=='true'||process.env.PILOT_WORKSPACE_UI_ENABLED!=='true'||!uuid.test(get('classId'))||id&&!uuid.test(id)||!['save','archive','restore'].includes(mode))return {ok:false,message:'簿本資料不完整。'};
 const subject=get('subject').trim(),name=get('name').trim();
 if(mode==='save'?(!subject||!name||subject.length>40||name.length>40):(!id||get('confirm')!=='yes'))return {ok:false,message:'請填寫名稱，或確認停用。'};
 try{const client=await serverClient(true),auth=await client.auth.getUser();if(auth.error||auth.data.user?.app_metadata.provider!=='google')return {ok:false,message:'請重新登入後核對資料。'};
 const response=mode==='save'?await client.rpc('save_pilot_workbook',{target_class:get('classId'),target_workbook:id||null,workbook_subject:subject,workbook_name:name}):await client.rpc('archive_pilot_workbook',{target_class:get('classId'),target_workbook:id,stop_using:mode==='archive'});
 if(response.error)return {ok:false,message:'未能儲存，請確認同科目沒有同名簿本、未達數量上限。'};
 for(const path of ['/workspace/workbooks','/workspace/contact-book','/workspace/homework','/workspace/homework/progress'])revalidatePath(path);
 const row=await client.from('pilot_workbooks').select('id,subject,name,archived').eq('class_id',get('classId')).eq('id',id||String(response.data)).single();
 return row.error?{ok:false,uncertain:true,message:'已儲存但未能讀回，請重新整理核對，勿重複新增。'}:{ok:true,message:'已儲存',book:row.data};
 }catch{return {ok:false,uncertain:true,message:'未收到結果，請重新整理核對，勿重複新增。'};}
}
