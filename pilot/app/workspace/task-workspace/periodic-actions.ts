'use server';
import {revalidatePath} from 'next/cache';import {serverClient} from '../../../lib/supabase';import {taskDefinition,type CustomTask} from '../../../lib/custom-tasks';
export async function savePeriodicTask(room:string,task:CustomTask){
 if(process.env.PILOT_CUSTOM_TASKS_ENABLED!=='true')return {ok:false,message:'功能尚未開放。'};
 try{const c=await serverClient(true),a=await c.auth.getUser();if(a.error||a.data.user?.app_metadata.provider!=='google')return {ok:false,message:'請重新登入；輸入保留。'};
 const r=await c.rpc('save_pilot_periodic_task',{room,task:task.id,term:task.term_id,definition:taskDefinition(task),schedule:task.periodic_schedule,expected_version:task.version}).abortSignal(AbortSignal.timeout(15000));if(r.error)return {ok:false,message:r.error.code==='PT409'?'設定已變更，請重新整理核對。':r.error.message?.includes('existing records')?'所選範圍會排除已有紀錄，請保留那些週／月。':r.error.message?.includes('different schedule')||r.error.message?.includes('source settings')?'已有紀錄的項目請保留原週期；範圍與截止日仍可調整。':'未能儲存，請確認名稱、範圍與截止日。'};
 for(const path of ['/workspace/periodic-checks','/workspace/debts','/workspace/rewards/rules','/display/learning','/display/debts'])revalidatePath(path);return {ok:true,version:Number(r.data),message:'已儲存'};
 }catch{return {ok:false,message:'儲存結果尚未確認，請保留輸入，核對後再重試。'};}
}
export async function deletePeriodicTask(room:string,task:string,version:number){
 if(process.env.PILOT_CUSTOM_TASKS_ENABLED!=='true'||process.env.PILOT_WORKSPACE_SHORTCUTS_ENABLED!=='true')return {ok:false,message:'功能尚未開放。'};
 try{const client=await serverClient(true),auth=await client.auth.getUser();if(auth.error||auth.data.user?.app_metadata.provider!=='google')return {ok:false,message:'請重新登入後再試。'};
 const result=await client.rpc('delete_empty_pilot_periodic_task',{room,task,expected_version:version}).abortSignal(AbortSignal.timeout(15000));
 if(result.error)return {ok:false,message:result.error.code==='PT409'?'項目已變更，請重新整理核對。':result.error.code==='23503'?'已有獎勵或扣點紀錄，請改用停用。':result.error.message.includes('history')?'已有檢核紀錄，請改用停用。':'未能刪除，請重新整理後核對。'};
 for(const path of ['/workspace/periodic-checks','/display/learning','/workspace/debts'])revalidatePath(path);return {ok:true,message:'已刪除'};
 }catch{return {ok:false,message:'刪除結果尚未確認，請重新整理核對。'};}
}
