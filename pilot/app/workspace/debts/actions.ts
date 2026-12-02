"use server";
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {serverClient} from '../../../lib/supabase';
export type DebtOrderResult={ok:boolean;message:string};
export async function saveDebtOrderInline(form:FormData):Promise<DebtOrderResult>{
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true'||process.env.PILOT_DEBT_PREFERENCES_ENABLED!=='true')return {ok:false,message:'個人排序目前未開放，請重新整理確認。'};
 const get=(key:string)=>String(form.get(key)??'');
 if(!['class','student','term'].every(key=>/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(get(key))))return {ok:false,message:'班級或學生資料不完整，未儲存。'};
 let keys:unknown;try{keys=JSON.parse(get('keys'));}catch{return {ok:false,message:'排序資料無效，未儲存。'};}
 const version=Number(get('version'));
 if(!Array.isArray(keys)||keys.length>2000||keys.some(key=>typeof key!=='string'||key.length>100)||!Number.isSafeInteger(version)||version<0)return {ok:false,message:'排序資料無效，未儲存。'};
 try{
  const client=await serverClient(true),auth=await client.auth.getUser();
  if(auth.error||!auth.data.user||auth.data.user.app_metadata.provider!=='google')return {ok:false,message:'登入暫時無法確認。請另開分頁登入，這裡的調整仍保留。'};
  const result=await client.rpc('save_pilot_debt_preference',{target_class:get('class'),target_student:get('student'),target_term:get('term'),priority_keys:keys,display_more:form.get('show_more')==='yes',expected_version:version});
  if(result.error)return {ok:false,message:'尚未確認儲存結果，設定也可能已在其他地方更新。請先核對最新資料；本次排序仍保留。'};
  revalidatePath('/workspace/debts');revalidatePath('/display/debts');
  return {ok:true,message:'個人顯示設定已儲存。'};
 }catch{return {ok:false,message:'未收到儲存結果。排序仍保留，請先核對最新紀錄再重試。'};}
}
export async function saveDebtOrder(form:FormData){
 if(process.env.PILOT_DEBT_PREFERENCES_ENABLED!=='true')redirect('/workspace/debts');
 const client=await serverClient(true),{data:{user},error}=await client.auth.getUser();if(error||!user)redirect('/login');
 const id=(name:string)=>String(form.get(name)??'');
 if(!['class','student','term'].every(name=>/^[a-f0-9-]{36}$/i.test(id(name))))redirect('/workspace/debts?error=order');
 let keys:unknown;try{keys=JSON.parse(String(form.get('keys')??''));}catch{redirect('/workspace/debts?error=order');}
 const version=Number(form.get('version'));
 if(!Array.isArray(keys)||keys.length>2000||keys.some(key=>typeof key!=='string'||key.length>100)||!Number.isInteger(version)||version<0)redirect('/workspace/debts?error=order');
 const result=await client.rpc('save_pilot_debt_preference',{target_class:id('class'),target_student:id('student'),target_term:id('term'),priority_keys:keys,display_more:form.get('show_more')==='yes',expected_version:version});
 revalidatePath('/workspace/debts');revalidatePath('/display/debts');
 redirect(`/workspace/debts?${result.error?'error=order':'notice=ordered'}`);
}
