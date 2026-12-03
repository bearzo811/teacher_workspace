'use server';
import {serverClient} from '../../../lib/supabase';
import {revalidatePath} from 'next/cache';
import {validReadingStatus} from '../../../lib/reading';
export async function savePassportStatus(form:FormData):Promise<{ok:boolean;message:string}>{
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true'||process.env.PILOT_PASSPORT_STATUS_ENABLED!=='true'||process.env.PILOT_PASSPORTS_ENABLED!=='true')return {ok:false,message:'護照三態尚未啟用，未儲存。'};
 const get=(key:string)=>String(form.get(key)??''),week=Number(get('week'));
 if(!['classId','passportId','studentId'].every(key=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(get(key)))||!Number.isInteger(week)||week<1||week>25||!validReadingStatus(get('status')))return {ok:false,message:'護照資料不完整，未儲存。'};
 try{const client=await serverClient(true),auth=await client.auth.getUser();if(auth.error||auth.data.user?.app_metadata.provider!=='google')return {ok:false,message:'請另開分頁重新登入，原狀態仍保留。'};
 const result=await client.rpc('set_pilot_passport_status',{target_class:get('classId'),target_passport:get('passportId'),target_student:get('studentId'),target_week:week,passport_status:get('status')});
 if(result.error)return {ok:false,message:'尚未確認儲存結果，請先核對最新紀錄再重試。'};
 for(const path of ['/workspace/passports','/workspace/debts','/workspace/today'])revalidatePath(path);
 return {ok:true,message:'已儲存。'};
 }catch{return {ok:false,message:'未收到儲存結果，請先核對最新紀錄再重試。'};}
}
