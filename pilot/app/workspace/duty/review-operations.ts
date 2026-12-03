'use server';
import {revalidatePath} from 'next/cache';
import {serverClient} from '../../../lib/supabase';
import {isVersionConflict} from '../../../lib/version-conflict';
export type DutyReviewResult={ok:boolean;message:string;version?:number};
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export async function saveDutyReview(form:FormData):Promise<DutyReviewResult>{
 const get=(key:string)=>String(form.get(key)??''),kind=get('kind'),action=get('action'),version=Number(get('version'));
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true'||!['cover','makeup'].includes(kind)||process.env[kind==='cover'?'PILOT_DUTY_SUBSTITUTES_ENABLED':'PILOT_DUTY_MAKEUPS_ENABLED']!=='true')return {ok:false,message:'目前未開放操作。'};
 if(!['class','record','request'].every(key=>uuid.test(get(key)))||!Number.isSafeInteger(version)||version<1||get('confirm')!=='yes')return {ok:false,message:'資料不完整，請重新整理。'};
 if(kind==='cover'?!['approve','cancel'].includes(action):!['schedule','complete','waive'].includes(action)||!get('note').trim()||get('note').trim().length>200||(action==='schedule'?!uuid.test(get('assignment')):!!get('assignment')))return {ok:false,message:'請補齊欄位。'};
 try{const client=await serverClient(true),auth=await client.auth.getUser();if(auth.error||auth.data.user?.app_metadata.provider!=='google')return {ok:false,message:'請另開分頁重新登入。'};
 const result=kind==='cover'?await client.rpc('review_pilot_duty_cover',{target_class:get('class'),target_cover:get('record'),expected_version:version,review_action:action,request_key:get('request')}):await client.rpc('manage_pilot_duty_makeup',{target_class:get('class'),target_makeup:get('record'),expected_version:version,makeup_action:action,target_assignment:get('assignment')||null,request_key:get('request'),action_note:get('note').trim()});
 if(result.error)return {ok:false,message:isVersionConflict(result.error)?'紀錄已更新，請重新整理。':'未能確認結果，請核對紀錄後再試。'};
 if(kind==='makeup'&&process.env.PILOT_DUTY_AUTOMATION_ENABLED==='true')await client.rpc('run_pilot_duty_automation',{target_class:get('class')});
 for(const path of ['/workspace/duty','/workspace/duty/covers','/workspace/duty/makeups','/workspace/today','/workspace/rewards','/display/lunch','/display/contact-book'])revalidatePath(path);
 return {ok:true,message:'已儲存。',version:kind==='cover'?Number(result.data):version+1};
 }catch{return {ok:false,message:'未收到結果，請先核對紀錄。'};}
}
export async function configureDutyAutomation(form:FormData):Promise<DutyReviewResult>{
 const classId=String(form.get('class')??''),enabled=String(form.get('enabled')??'');
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true'||process.env.PILOT_DUTY_AUTOMATION_ENABLED!=='true'||!uuid.test(classId)||!['true','false'].includes(enabled))return {ok:false,message:'自動代班尚未開放。'};
 try{const client=await serverClient(true),auth=await client.auth.getUser();if(auth.error||auth.data.user?.app_metadata.provider!=='google')return {ok:false,message:'請重新登入。'};const result=await client.rpc('configure_pilot_duty_automation',{target_class:classId,is_enabled:enabled==='true'});if(result.error)return {ok:false,message:'未能儲存，請核對班級設定。'};revalidatePath('/workspace/duty/covers');revalidatePath('/workspace/duty/makeups');return {ok:true,message:'已儲存。'};}catch{return {ok:false,message:'未收到結果，請核對設定。'};}
}
