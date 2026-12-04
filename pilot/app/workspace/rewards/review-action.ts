'use server';
import {revalidatePath} from 'next/cache';
import {serverClient} from '../../../lib/supabase';
import {rewardAdjustment,rewardDisplay} from '../../../lib/rewards';
import type {LedgerEntry} from '../../../lib/reward-ledger-review';
export type LedgerResult={ok:boolean;message:string;balance?:{coins:number;xp:number};entry?:LedgerEntry;entries?:LedgerEntry[]};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function access(classId:string,studentId:string){if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true'||process.env.PILOT_REWARD_LEDGER_ENABLED!=='true'||!uuid.test(classId)||!uuid.test(studentId))throw new Error('disabled');const client=await serverClient(true),auth=await client.auth.getUser();if(auth.error||auth.data.user?.app_metadata.provider!=='google')throw new Error('auth');const student=await client.from('pilot_students').select('id').eq('class_id',classId).eq('id',studentId).is('deleted_at',null).single();if(student.error)throw new Error('student');return client;}
export async function readLedgerReview(classId:string,studentId:string):Promise<LedgerResult>{
 try{const client=await access(classId,studentId);const [ledger,balance]=await Promise.all([client.from('pilot_reward_ledger').select('id,coin_delta,xp_delta,reason,created_at').eq('class_id',classId).eq('student_id',studentId).order('created_at',{ascending:false}).order('id').limit(100),client.from('pilot_reward_balances').select('coin_net,xp_total').eq('class_id',classId).eq('student_id',studentId).maybeSingle()]);const value=rewardDisplay(balance.data?.coin_net,balance.data?.xp_total);if(ledger.error||balance.error||!value)return {ok:false,message:'帳本暫時無法載入，請重試。'};return {ok:true,message:'',entries:ledger.data as LedgerEntry[],balance:{coins:value.coins,xp:value.xp}};
 }catch{return {ok:false,message:'無法載入，請重新登入或重新整理。'};}
}
export async function saveLedgerReview(form:FormData):Promise<LedgerResult>{
 const get=(key:string)=>String(form.get(key)??''),coins=rewardAdjustment(get('coins')),xp=rewardAdjustment(get('xp')),reason=get('reason').trim();if(!uuid.test(get('requestId'))||coins===null||xp===null||!coins&&!xp||!reason||reason.length>200)return {ok:false,message:'請填寫有效增減與原因。'};
 try{const client=await access(get('classId'),get('studentId'));const saved=await client.rpc('adjust_pilot_rewards',{target_class:get('classId'),target_student:get('studentId'),request_key:get('requestId'),coins,xp,adjustment_reason:reason});if(saved.error)return {ok:false,message:'未能確認結果，請核對帳本；XP 不可扣成負數。'};
 for(const path of ['/workspace/rewards','/workspace/today','/display/students','/display/shop'])revalidatePath(path);
 const [balance,entry]=await Promise.all([client.from('pilot_reward_balances').select('coin_net,xp_total').eq('class_id',get('classId')).eq('student_id',get('studentId')).maybeSingle(),client.from('pilot_reward_ledger').select('id,coin_delta,xp_delta,reason,created_at').eq('class_id',get('classId')).eq('student_id',get('studentId')).eq('id',String(saved.data)).single()]);const value=rewardDisplay(balance.data?.coin_net,balance.data?.xp_total);return {ok:true,message:balance.error||entry.error||!value?'已記錄，請重新整理核對餘額。':'調整已記錄。',...(!balance.error&&value?{balance:{coins:value.coins,xp:value.xp}}:{}),...(!entry.error?{entry:entry.data as LedgerEntry}:{})};
 }catch{return {ok:false,message:'未收到結果，請核對帳本後再試。相同請求不會重複加扣。'};}
}
