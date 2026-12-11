'use server';
import {serverClient} from '../../../lib/supabase';
import {revalidatePath} from 'next/cache';
import {validAttendanceDay} from '../../../lib/attendance';
import {validReturnTask} from '../../../lib/return-days';
import {validRoutine} from '../../../lib/routines';
export type RoutineResult={ok:boolean;message:string};
export async function saveRoutineInline(form:FormData):Promise<RoutineResult>{
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true'||process.env.PILOT_ROUTINES_ENABLED!=='true')return {ok:false,message:'任務操作尚未啟用，未儲存。'};
 const get=(key:string)=>String(form.get(key)??'');
 const returning=get('mode')==='return';if(returning&&process.env.PILOT_RETURN_DAYS_ENABLED!=='true')return {ok:false,message:'返校日任務尚未開放。'};
 if(!(returning?['classId','studentId']:['classId','termId','studentId']).every(key=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(get(key)))||!validAttendanceDay(get('day'))||!(returning?validReturnTask(get('task')):validRoutine(get('task')))||!['true','false'].includes(get('state')))return {ok:false,message:'任務或日期資料不完整，未儲存。'};
 try{const client=await serverClient(true),auth=await client.auth.getUser();if(auth.error||auth.data.user?.app_metadata.provider!=='google')return {ok:false,message:'請另開分頁重新登入，原狀態保留。'};
 const result=returning?await client.rpc('set_pilot_return_check',{target_class:get('classId'),target_student:get('studentId'),target_day:get('day'),routine_key:get('task'),is_completed:get('state')==='true'}):await client.rpc('set_pilot_routine_check',{target_class:get('classId'),target_term:get('termId'),target_student:get('studentId'),target_day:get('day'),routine_key:get('task'),is_completed:get('state')==='true'});
 if(result.error)return {ok:false,message:'尚未確認儲存結果，請核對上課日、出缺席、聯絡簿與最新紀錄再重試。'};
 for(const path of ['/workspace/life-tasks','/workspace/routines','/workspace/today','/workspace/rewards','/display'])revalidatePath(path);
 return {ok:true,message:'任務已儲存。'};
 }catch{return {ok:false,message:'未收到結果，請先核對最新紀錄再重試。'};}
}
