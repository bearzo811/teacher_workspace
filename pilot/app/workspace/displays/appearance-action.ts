'use server';
import {revalidatePath} from 'next/cache';
import {serverClient} from '../../../lib/supabase';
import {displaySections,validDisplayFont,type DisplaySettings} from '../../../lib/display-settings';
export type AppearanceResult={ok:boolean;message:string;settings?:DisplaySettings};
export async function saveAppearanceReview(form:FormData):Promise<AppearanceResult>{
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true'||process.env.PILOT_DISPLAY_PAIRING_ENABLED!=='true'||process.env.PILOT_DISPLAY_APPEARANCE_ENABLED!=='true')return {ok:false,message:'電子白板畫面設定尚未開放。'};
 const classId=String(form.get('classId')??''),font=Number(form.get('font')),version=Number(form.get('version')),sections=form.getAll('section').map(String);if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(classId)||!validDisplayFont(font)||!Number.isInteger(version)||version<0||sections.some(id=>!displaySections.some(section=>section.id===id)))return {ok:false,message:'字級須為 16～32，請檢查分頁設定。'};
 try{const client=await serverClient(true),auth=await client.auth.getUser();if(auth.error||auth.data.user?.app_metadata.provider!=='google')return {ok:false,message:'請另開分頁重新登入。'};
 const saved=await client.rpc('save_pilot_display_settings',{target_class:classId,font_size:font,sections,expected_version:version});if(saved.error)return {ok:false,message:'未能儲存，請重新整理核對最新設定。'};revalidatePath('/workspace/displays');revalidatePath('/display','layout');
 const row=await client.from('pilot_display_settings').select('base_font,visible_sections,version').eq('class_id',classId).single();return {ok:true,message:row.error?'已儲存，請重新整理核對。':'電子白板畫面設定已儲存。',...(row.data?{settings:row.data as DisplaySettings}:{})};
 }catch{return {ok:false,message:'未收到結果，請重新整理核對。'};}
}
