'use server';
import {serverClient} from '../../../lib/supabase';
import {revalidatePath} from 'next/cache';
import {validAttendanceDay} from '../../../lib/attendance';
export type AttendanceResult={ok:boolean;message:string};
export async function saveAttendanceInline(form:FormData):Promise<AttendanceResult>{
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true'||process.env.PILOT_ATTENDANCE_ENABLED!=='true')return {ok:false,message:'出缺席操作目前未開放，未儲存。'};
 const get=(key:string)=>String(form.get(key)??'');
 if(!['classId','studentId'].every(key=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(get(key)))||!validAttendanceDay(get('day'))||!['present','absent'].includes(get('state')))return {ok:false,message:'日期或學生資料不完整，未儲存。'};
 try{const client=await serverClient(true),auth=await client.auth.getUser();if(auth.error||auth.data.user?.app_metadata.provider!=='google')return {ok:false,message:'請另開分頁重新登入，原狀態仍保留。'};
 const result=await client.rpc('set_pilot_attendance',{target_class:get('classId'),target_student:get('studentId'),target_day:get('day'),is_absent:get('state')==='absent'});
 if(result.error)return {ok:false,message:'尚未確認儲存結果，請先核對最新紀錄再重試。'};
 for(const path of ['/workspace/attendance','/workspace/today','/workspace/routines','/workspace/return-days','/workspace/duty','/workspace/duty/covers','/display/contact-book','/display/lunch','/display'])revalidatePath(path);
 return {ok:true,message:'出缺席已儲存。'};
 }catch{return {ok:false,message:'未收到儲存結果，請先核對最新紀錄再重試。'};}
}
