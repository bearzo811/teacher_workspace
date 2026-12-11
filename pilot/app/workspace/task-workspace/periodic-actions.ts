'use server';
import {revalidatePath} from 'next/cache';import {serverClient} from '../../../lib/supabase';import {taskDefinition,type CustomTask} from '../../../lib/custom-tasks';
export async function savePeriodicTask(room:string,task:CustomTask){
 if(process.env.PILOT_CUSTOM_TASKS_ENABLED!=='true')return {ok:false,message:'功能尚未開放。'};
 try{const c=await serverClient(true),a=await c.auth.getUser();if(a.error||a.data.user?.app_metadata.provider!=='google')return {ok:false,message:'請重新登入；輸入保留。'};
 const r=await c.rpc('save_pilot_periodic_task',{room,task:task.id,term:task.term_id,definition:taskDefinition(task),schedule:task.periodic_schedule,expected_version:task.version}).abortSignal(AbortSignal.timeout(15000));if(r.error)return {ok:false,message:r.error.code==='PT409'?'設定已變更，請重新整理核對。':r.error.message?.includes('existing records')?'所選範圍會排除已有紀錄，請保留那些週／月。':r.error.message?.includes('different schedule')||r.error.message?.includes('source settings')?'已有紀錄的項目請保留原週期；範圍與截止日仍可調整。':'未能儲存，請確認名稱、範圍與截止日。'};
 for(const path of ['/workspace/periodic-checks','/workspace/debts','/workspace/rewards/rules','/display/learning','/display/debts'])revalidatePath(path);return {ok:true,version:Number(r.data),message:'已儲存'};
 }catch{return {ok:false,message:'儲存結果尚未確認，請保留輸入，核對後再重試。'};}
}
