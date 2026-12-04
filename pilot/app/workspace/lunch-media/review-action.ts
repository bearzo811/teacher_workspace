'use server';
import {revalidatePath} from 'next/cache';
import {serverClient} from '../../../lib/supabase';
import {youtubeVideoId,validLunchMedia,type LunchMedia} from '../../../lib/lunch-media';
import {isVersionConflict} from '../../../lib/version-conflict';
export type MediaResult={ok:boolean;message:string;media?:LunchMedia};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function saveMediaReview(form:FormData):Promise<MediaResult>{
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true'||process.env.PILOT_LUNCH_MEDIA_ENABLED!=='true')return {ok:false,message:'午餐影音尚未開放。'};
 const get=(key:string)=>String(form.get(key)??''),mode=get('mode'),version=Number(get('version')),video=mode==='stop'?null:youtubeVideoId(get('url')),title=mode==='stop'?'':get('title').trim();
 if(!uuid.test(get('classId'))||!uuid.test(get('requestId'))||!['set','stop'].includes(mode)||!Number.isSafeInteger(version)||version<0||title.length>120||mode==='set'&&!video)return {ok:false,message:'請貼上有效 YouTube 影片連結。'};
 try{const client=await serverClient(true),auth=await client.auth.getUser();if(auth.error||auth.data.user?.app_metadata.provider!=='google')return {ok:false,message:'請另開分頁重新登入。'};
 const saved=await client.rpc('set_pilot_lunch_media',{target_class:get('classId'),target_video:video,target_title:title,expected_version:version,request_key:get('requestId')});if(saved.error)return {ok:false,message:isVersionConflict(saved.error)?'影片設定已更新，請重新整理後再試。':'未能確認設定，請核對目前影片後重試。'};
 revalidatePath('/workspace/lunch-media');revalidatePath('/display/lunch');
 const row=await client.from('pilot_lunch_media').select('video_id,title,version').eq('class_id',get('classId')).maybeSingle();return {ok:true,message:row.error||!validLunchMedia(row.data)?'已儲存，請重新整理核對。':mode==='stop'?'影音已清空。':'已送出播放設定。',...(!row.error&&validLunchMedia(row.data)?{media:row.data}:{})};
 }catch{return {ok:false,message:'未收到結果，請核對目前影片；重試相同請求不會重複執行。'};}
}
