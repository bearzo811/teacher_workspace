'use server';
import {revalidatePath} from 'next/cache';
import {serverClient} from '../../../lib/supabase';
import {rewardActions} from '../../../lib/backpack';
import {isVersionConflict} from '../../../lib/version-conflict';
import type {BackpackReward} from '../../../lib/backpack-review';
export type BackpackResult={ok:boolean;message:string;reward?:BackpackReward};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function saveBackpackReview(form:FormData):Promise<BackpackResult>{
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true'||process.env.PILOT_BACKPACK_ENABLED!=='true')return {ok:false,message:'背包管理尚未開放。'};
 const get=(key:string)=>String(form.get(key)??''),action=get('action'),note=get('note').trim(),student=get('studentId');
 if(!['classId','studentId','requestId'].every(key=>uuid.test(get(key)))||!note||note.length>200||get('confirm')!=='yes')return {ok:false,message:'請補齊學生、原因與確認。'};
 try{const client=await serverClient(true),auth=await client.auth.getUser();if(auth.error||auth.data.user?.app_metadata.provider!=='google')return {ok:false,message:'請另開分頁重新登入。'};
 let id=get('rewardId');
 if(action==='gift'){
 if(!uuid.test(get('itemId')))return {ok:false,message:'請選擇獎品。'};
 const result=await client.rpc('gift_pilot_reward',{target_class:get('classId'),target_student:student,target_item:get('itemId'),request_key:get('requestId'),gift_note:note});if(result.error)return {ok:false,message:'未能確認贈送結果，請核對背包後再試。'};id=String(result.data);
 }else{
 const version=get('version');if(!uuid.test(id)||!Object.hasOwn(rewardActions,action)||!/^\d{1,7}$/.test(version)||Number(version)<1||Number(version)>1000000)return {ok:false,message:'資料不完整，請重新整理。'};
 const current=await client.from('pilot_student_rewards').select('source').eq('class_id',get('classId')).eq('student_id',student).eq('id',id).single();
 if(current.error||(current.data.source==='purchase'&&process.env.PILOT_PURCHASE_FULFILLMENT_ENABLED!=='true'))return {ok:false,message:'目前無法處理這份獎品。'};
 const result=await client.rpc('manage_pilot_reward',{target_class:get('classId'),target_student:student,target_reward:id,request_key:get('requestId'),expected_version:Number(version),reward_action:action,action_note:note});if(result.error)return {ok:false,message:isVersionConflict(result.error)?'獎品已變動，請重新整理。':'未能確認結果，請核對最新紀錄。'};
 }
 for(const path of ['/workspace/backpacks','/workspace/backpacks/requests','/workspace/today','/display/backpack'])revalidatePath(path);
 const result=await client.from('pilot_student_rewards').select('id,student_id,item_name,item_icon,description,source,price_paid,status,version,created_at,requested_at').eq('class_id',get('classId')).eq('student_id',student).eq('id',id).single();
 return {ok:true,message:result.error?'已儲存，請重新整理核對。':'已儲存。',...(result.data?{reward:result.data as BackpackReward}:{})};
 }catch{return {ok:false,message:'未收到結果，請核對背包後再試。'};}
}
