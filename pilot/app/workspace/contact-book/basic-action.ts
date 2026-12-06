'use server';
import {serverClient} from '../../../lib/supabase';
import {revalidatePath} from 'next/cache';
import {validDate} from '../../../lib/calendar';
export async function saveBasicContact(classId:string,day:string,content:string,version:number){
 if(process.env.PILOT_PROGRESSIVE_MODULES_ENABLED!=='true'||!validDate(day)||content.length>5000||!Number.isSafeInteger(version)||version<0)return {ok:false,message:'請檢查日期與內容。'};
 try{const client=await serverClient(true),auth=await client.auth.getUser();if(auth.error||auth.data.user?.app_metadata.provider!=='google')return {ok:false,message:'請重新登入。'};
 const result=await client.rpc('save_pilot_contact_entry',{target_class:classId,target_day:day,entry_content:content,expected_version:version});if(result.error)return {ok:false,message:'未能確認儲存結果，請重新整理核對；其他分頁可能已修改。',uncertain:true};revalidatePath('/workspace/contact-book');return {ok:true,message:'已儲存',version:Number(result.data)};
 }catch{return {ok:false,message:'未收到結果，請重新整理核對。',uncertain:true};}
}
