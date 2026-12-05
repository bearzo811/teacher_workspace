'use server';
import {revalidatePath} from 'next/cache';
import {serverClient} from '../../../lib/supabase';
import {validAttendanceDay} from '../../../lib/attendance';
export async function saveReturnSettings(form:FormData):Promise<{ok:boolean;message:string}>{
 const classId=String(form.get('classId')??''),day=String(form.get('day')??''),label=String(form.get('label')??'').trim();
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true'||process.env.PILOT_RETURN_DAYS_ENABLED!=='true'||!validAttendanceDay(day)||!label||label.length>60||!/^[a-f0-9-]{36}$/i.test(classId))return {ok:false,message:'請確認日期與名稱。'};
 try{const client=await serverClient(true),auth=await client.auth.getUser();if(auth.error||auth.data.user?.app_metadata.provider!=='google')return {ok:false,message:'請重新登入後核對設定。'};
 const result=await client.rpc('save_pilot_return_day',{target_class:classId,target_day:day,day_label:label,is_enabled:form.get('enabled')==='yes'});
 if(result.error)return {ok:false,message:'未能儲存，請核對最新日期設定。'};
 for(const path of ['/workspace/calendar','/workspace/routines','/workspace/today','/display'])revalidatePath(path);
 return {ok:true,message:'已儲存。'};
 }catch{return {ok:false,message:'未收到結果，請重新整理核對。'};}
}
