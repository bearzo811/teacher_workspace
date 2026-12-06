'use server';
import {serverClient} from '../../../lib/supabase';
import {revalidatePath} from 'next/cache';
export async function createInitialClass(name:string,names:string[]){
 if(process.env.PILOT_PROGRESSIVE_MODULES_ENABLED!=='true'||typeof name!=='string'||!name.trim()||name.trim().length>80||!Array.isArray(names)||names.length<1||names.length>35||names.some(value=>typeof value!=='string'||!value.trim()||value.length>80))return {ok:false,message:'請檢查班名與學生名單。'};
 try{const client=await serverClient(true),auth=await client.auth.getUser();if(auth.error||auth.data.user?.app_metadata.provider!=='google')return {ok:false,message:'請重新登入後再試。'};
 const result=await client.rpc('create_pilot_class_with_roster',{class_name:name.trim(),student_names:names});if(result.error)return {ok:false,message:'未能確認建立結果，請重新整理核對；每人限一個使用中班級。',uncertain:true};revalidatePath('/workspace','layout');return {ok:true,message:'班級與名單已建立。'};
 }catch{return {ok:false,message:'未收到結果，請重新整理核對。',uncertain:true};}
}
