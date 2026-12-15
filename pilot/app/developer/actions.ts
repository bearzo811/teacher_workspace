'use server';
import {revalidatePath} from 'next/cache';
import {developerClient} from '../../lib/developer.server';
import {developerMessage,type ResetPlan} from '../../lib/developer';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export async function developerAction(kind:'prepare'|'reset'|'welcome'|'restore',target:string,request:string,confirmation='',note=''):Promise<{ok:boolean;message:string;plan?:ResetPlan}>{
 const client=await developerClient(true);
 if(!uuid.test(target)||!uuid.test(request)||confirmation.length>80||note.length>200)return {ok:false,message:'請確認操作對象與必填欄位。'};
 const result=kind==='prepare'?await client.rpc('prepare_pilot_developer_reset',{target_class:target}):kind==='welcome'?await client.rpc('replay_pilot_welcome',{target_teacher:target,request_key:request}):kind==='reset'?await client.rpc('execute_pilot_developer_reset',{target_plan:target,request_key:request,confirmation,action_note:note}):kind==='restore'?await client.rpc('restore_pilot_developer_reset',{target_event:target,request_key:request,confirmation}):null;
 if(!result||result.error)return {ok:false,message:developerMessage(result?.error)};
 if(kind!=='prepare'){revalidatePath('/developer');revalidatePath('/workspace','layout');revalidatePath('/display','layout');}
 return {ok:true,message:kind==='welcome'?'已安排下次開啟工作台時重新顯示提示。':kind==='reset'?'已封存原班級，老師可重新建立。':kind==='restore'?'已復原班級；商店、獎勵與電子白板配對保持關閉。':'請核對影響範圍。',...(kind==='prepare'?{plan:result.data as ResetPlan}:{})};
}
