'use server';
import {serverClient} from '../../../lib/supabase';
import {revalidatePath} from 'next/cache';
import {validHomeworkStatus} from '../../../lib/homework';
export type HomeworkResult={ok:boolean;message:string};
async function saveReview(form:FormData,workbookOnly:boolean):Promise<HomeworkResult>{
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true'||process.env.PILOT_HOMEWORK_CHECKS_ENABLED!=='true')return {ok:false,message:'此檢核介面目前未開放，請重新整理。'};
 const ids=['classId','assignmentId','studentId'].map(key=>String(form.get(key)??'')),status=String(form.get('status')??'');
 if(ids.some(id=>!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))||!validHomeworkStatus(status))return {ok:false,message:'請確認學生、作業與狀態。'};
 try{
  const client=await serverClient(true),auth=await client.auth.getUser();
  if(auth.error||!auth.data.user||auth.data.user.app_metadata.provider!=='google')return {ok:false,message:'登入暫時無法驗證，請另開分頁登入，再核對最後紀錄。'};
  if(workbookOnly){
   const assignment=await client.from('pilot_assignments').select('term_id,workbook_id').eq('class_id',ids[0]).eq('id',ids[1]).eq('archived',false).maybeSingle();
   if(assignment.error||!assignment.data)return {ok:false,message:'無法確認這項作業，請重新整理後核對。'};
   const [term,book]=await Promise.all([client.from('pilot_terms').select('id').eq('class_id',ids[0]).eq('id',assignment.data.term_id).eq('active',true).maybeSingle(),client.from('pilot_workbooks').select('id').eq('class_id',ids[0]).eq('id',assignment.data.workbook_id).eq('archived',false).maybeSingle()]);
   if(term.error||book.error||!term.data||!book.data)return {ok:false,message:'歷史學期或停用簿本維持唯讀。請重新整理核對目前設定。'};
  }
  const result=await client.rpc('set_pilot_homework_check',{target_class:ids[0],target_assignment:ids[1],target_student:ids[2],homework_status:status});
  if(result.error)return {ok:false,message:'尚未儲存。請確認作業、學生及班級功能仍可使用，再重試。'};
  for(const path of ['/workspace/homework','/workspace/homework/progress','/workspace/today','/workspace/debts','/workspace/rewards'])revalidatePath(path);
  return {ok:true,message:'狀態已儲存；獎勵依本班已啟用規則處理。'};
 }catch{return {ok:false,message:'未收到儲存結果。請先核對最後紀錄，再決定是否重試。'};}
}
export async function reviewHomework(form:FormData):Promise<HomeworkResult>{return saveReview(form,false);}
export async function reviewWorkbookHomework(form:FormData):Promise<HomeworkResult>{return saveReview(form,true);}
