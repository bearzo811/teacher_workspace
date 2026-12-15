'use server';
import {revalidatePath} from 'next/cache';
import {serverClient} from '../../../lib/supabase';
import {validDate} from '../../../lib/calendar';
export type ContactResult={ok:boolean;message:string;refreshRequired?:boolean};
const uuid=(value:string)=>/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);
export async function submitContact(_previous:ContactResult,form:FormData):Promise<ContactResult>{
 const started=performance.now();
 const get=(key:string)=>String(form.get(key)??''),kind=get('operation'),classId=get('classId'),termId=get('termId'),day=get('day');
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true'||process.env.PILOT_CONTACT_BOOK_ENABLED!=='true')return {ok:false,message:'新版編寫功能目前未開放。請重新整理。'};
 if(!uuid(classId)||!validDate(day)||!['notes','assignment','archive','restore'].includes(kind))return {ok:false,message:'資料不完整，請先核對日期與班級。輸入內容仍保留。'};
 try{
  const client=await serverClient(true),auth=await client.auth.getUser();
  if(auth.error||!auth.data.user||auth.data.user.app_metadata.provider!=='google')return {ok:false,message:'登入暫時無法驗證，請另開分頁重新登入，再回來核對是否已儲存。'};
  console.info('pilot_contact_save',{phase:'auth',operation:kind,ms:Math.round(performance.now()-started)});
  let remembered=false;const rpcStarted=performance.now();let result;
  if(kind==='notes'){
   const notes=get('notes').trim();if(!uuid(termId)||notes.length>3000)return {ok:false,message:'叮嚀最多 3000 字，請確認學期與內容。'};
   result=await client.rpc('save_pilot_contact_notes',{target_class:classId,target_term:termId,target_day:day,contact_notes:notes});
  }else if(kind==='assignment'){
   const content=get('content').trim(),assignment=get('assignmentId');let book=get('workbookId');
   if(book==='new'&&!assignment&&uuid(termId)&&content&&content.length<=200){
    const subject=get('subject').trim(),name=get('name').trim();
    if(!subject||!name||subject.length>40||name.length>40||process.env.PILOT_WORKBOOKS_ENABLED!=='true')return {ok:false,message:'請填寫科目與簿本名稱。'};
    const rows=await client.from('pilot_workbooks').select('id,name,subject').eq('class_id',classId).eq('archived',false);
    if(rows.error)return {ok:false,message:'簿本讀取失敗，請再試一次。'};
    const match=rows.data.find(row=>row.subject.toLowerCase()===subject.toLowerCase()&&row.name.toLowerCase()===name.toLowerCase());
    if(match)book=match.id;
    else{
     const saved=await client.rpc('save_pilot_workbook',{target_class:classId,target_workbook:null,workbook_subject:subject,workbook_name:name});
     if(saved.error||!saved.data)return {ok:false,message:'未能確認新增簿本，請核對簿本清單。作業尚未送出。'};
     book=String(saved.data);remembered=true;
     revalidatePath('/workspace/workbooks');
    }
   }
   if(!uuid(termId)||!uuid(book)||(assignment&&!uuid(assignment))||!content||content.length>200)return {ok:false,message:'請選擇簿本並填寫 1～200 字的頁數或課次。'};
   result=await client.rpc('save_pilot_assignment',{target_class:classId,target_term:termId,target_day:day,target_assignment:assignment||null,target_workbook:book,assignment_content:content,restrict_break:get('break')==='yes',restrict_shop:get('shop')==='yes'});
  }else{
   const assignment=get('assignmentId');if(!uuid(assignment)||get('confirm')!=='yes')return {ok:false,message:'請先確認這項作業的移除或復原操作。'};
   result=await client.rpc('archive_pilot_assignment',{target_class:classId,target_assignment:assignment,remove_assignment:kind==='archive'});
  }
  console.info('pilot_contact_save',{phase:'write',operation:kind,ms:Math.round(performance.now()-rpcStarted),ok:!result.error,code:result.error?.code??null});
  if(result.error)return {ok:false,message:remembered?'簿本已建立，作業未儲存。請確認日期與上課日後重試。':result.error.code==='42501'?'目前沒有操作權限，或班級／模組狀態已改變。請核對設定。':'尚未儲存。請確認日期為啟用學期的上課日、簿本可用；新增作業還需有下一個上課日。每日最多 50 項（含移除）。'};
  for(const path of ['/workspace/contact-book','/workspace/today','/workspace/homework','/workspace/debts'])revalidatePath(path);
  return {ok:true,message:remembered?'作業已儲存，下次可直接選用這本簿本。':kind==='notes'?'叮嚀已儲存。':kind==='archive'?'作業已移除，可在下方復原。':kind==='restore'?'作業已復原。':'作業已儲存。'};
 }catch{return {ok:false,message:'連線中斷，尚無法確認是否儲存。內容仍保留；請先另開分頁查看最後紀錄，避免重複新增。'};}
}
