'use server';
import {serverClient} from '../../../lib/supabase';
import {revalidatePath} from 'next/cache';
export type ReviewResult={ok:boolean;message:string;changed?:boolean;auth?:boolean};
const uuid=(v:string)=>/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
export async function reviewWorkspaceTask(form:FormData):Promise<ReviewResult>{
 const value=(key:string)=>String(form.get(key)??''),kind=value('kind'),targetClass=value('class'),entity=value('entity'),student=value('student');
 if(!uuid(targetClass)||!uuid(entity)||!uuid(student)||!['homework','cover','reward'].includes(kind))return {ok:false,message:'資料格式不完整，請重新整理後再試。'};
 const client=await serverClient(true),auth=await client.auth.getUser();
 if(auth.error||!auth.data.user||auth.data.user.app_metadata.provider!=='google')return {ok:false,auth:true,message:'登入已過期或暫時無法驗證。請重新登入後，先核對最後紀錄。'};
 let result;
 if(kind==='homework'){
  const status=value('status'),stamp=value('stamp');
  if(process.env.PILOT_HOMEWORK_CHECKS_ENABLED!=='true'||!['completed','correction'].includes(status)||!stamp||!Number.isFinite(Date.parse(stamp)))return {ok:false,message:'請確認作業功能與檢查結果，再重新整理。'};
  result=await client.rpc('review_pilot_pending_homework',{target_class:targetClass,target_assignment:entity,target_student:student,expected_updated_at:stamp,homework_status:status});
 }else{
  const version=Number(value('version')),request=value('request');
  if(!Number.isSafeInteger(version)||version<1||!uuid(request)||form.get('confirm')!=='yes')return {ok:false,message:'請勾選實際完成確認，再執行這筆操作。'};
  if(kind==='cover'){
   if(process.env.PILOT_DUTY_SUBSTITUTES_ENABLED!=='true')return {ok:false,message:'代班處理尚未開放。'};
   result=await client.rpc('review_pilot_duty_cover',{target_class:targetClass,target_cover:entity,expected_version:version,review_action:'approve',request_key:request});
  }else{
   const note=value('note').trim();if(process.env.PILOT_BACKPACK_ENABLED!=='true'||!note||note.length>200)return {ok:false,message:'請填寫 1～200 字的核銷註記。'};
   // Match the existing teacher fulfillment feature gate before invoking the protected RPC.
   const reward=await client.from('pilot_student_rewards').select('source').eq('class_id',targetClass).eq('id',entity).eq('student_id',student).maybeSingle();
   if(reward.error||!reward.data)return {ok:false,message:'獎品資料無法確認，請重新整理或查看背包。'};
   if(reward.data.source==='purchase'&&process.env.PILOT_PURCHASE_FULFILLMENT_ENABLED!=='true')return {ok:false,message:'已購獎品處理尚未啟用。'};
   result=await client.rpc('manage_pilot_reward',{target_class:targetClass,target_student:student,target_reward:entity,request_key:request,expected_version:version,reward_action:'redeem',action_note:note});
  }
 }
 if(result.error){const changed=['PT409','23514'].includes(result.error.code);return {ok:false,changed,message:changed?'資料可能已由其他操作處理。請重新整理核對，系統沒有覆蓋新結果。':result.error.code==='42501'?'目前無權處理，或班級／模組狀態已變更。請重新整理後確認。':'尚未確認儲存成功。請重試；若持續失敗，先重新整理核對最後紀錄。'};}
 for(const path of ['/workspace/today','/workspace/homework','/workspace/backpacks','/workspace/backpacks/requests','/workspace/duty','/workspace/duty/covers','/workspace/duty/makeups','/workspace/rewards','/display/contact-book','/display/debts','/display/lunch','/display/backpack'])revalidatePath(path);
 return {ok:true,message:kind==='homework'?(value('status')==='completed'?'作業已確認完成，獎勵依本班已開啟規則結算。':'已標記需要訂正；作業仍算已交。'):kind==='cover'?'已確認代班，約定金幣已依規則處理。':'已核銷這一份獎品，不會再次扣幣。'};
}
