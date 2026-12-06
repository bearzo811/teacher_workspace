'use server';
import {serverClient} from '../../../lib/supabase';
import {revalidatePath} from 'next/cache';
export async function saveRosterBatch(classId:string,names:string[]){
 if(process.env.PILOT_PROGRESSIVE_MODULES_ENABLED!=='true'||!Array.isArray(names)||names.length<1||names.length>35||names.some(name=>typeof name!=='string'||!name.trim()||name.length>80))return {ok:false,message:'請檢查學生名單。'};
 try{const client=await serverClient(true),auth=await client.auth.getUser();if(auth.error||auth.data.user?.app_metadata.provider!=='google')return {ok:false,message:'請重新登入。'};
 const result=await client.rpc('add_pilot_students_batch',{target_class:classId,student_names:names});if(result.error)return {ok:false,message:'未能確認結果，請重新整理核對；僅空白名冊可整批新增。',uncertain:true};revalidatePath('/workspace','layout');return {ok:true,message:'名單已儲存'};
 }catch{return {ok:false,message:'未收到結果，請重新整理核對。',uncertain:true};}
}
