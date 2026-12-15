'use server';
import {revalidatePath} from 'next/cache';
import {serverClient} from '../../../lib/supabase';
import {validDate,validRange,type DayOverride} from '../../../lib/calendar';
import type {CalendarEvent} from '../../../lib/events';
import {isVersionConflict} from '../../../lib/version-conflict';
export type CalendarResult={ok:boolean;message:string;event?:CalendarEvent;day?:string;override?:DayOverride|null;termId?:string;uncertain?:boolean};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function saveCalendarReview(form:FormData):Promise<CalendarResult>{
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true'||process.env.PILOT_CALENDAR_ENABLED!=='true')return {ok:false,message:'行事曆尚未開放。'};
 const get=(key:string)=>String(form.get(key)??''),mode=get('mode'),classId=get('classId'),creating=mode==='event'&&!get('eventId')||mode==='create';
 if(!uuid.test(classId)||!['event','archive','restore','day','create','update','activate'].includes(mode))return {ok:false,message:'資料不完整，請重新整理。'};
 try{const client=await serverClient(true),auth=await client.auth.getUser();if(auth.error||auth.data.user?.app_metadata.provider!=='google')return {ok:false,message:'請另開分頁重新登入。'};
 let result:CalendarResult;
 if(['event','archive','restore'].includes(mode)){
 if(process.env.PILOT_EVENTS_ENABLED!=='true')return {ok:false,message:'活動尚未開放。'};
 let id=get('eventId');if(id&&!uuid.test(id))return {ok:false,message:'活動資料不完整。'};
 if(mode==='event'){
 const day=get('day'),title=get('title').trim(),note=get('note').trim();if(!title||title.length>80||note.length>500||!validDate(day)||day<'2000-01-01'||day>'2100-12-31')return {ok:false,message:'請檢查活動名稱與日期。'};
 const saved=await client.rpc('save_pilot_event',{target_class:classId,target_event:id||null,event_title:title,event_day:day,event_note:note,show_countdown:get('countdown')==='yes'});
 if(saved.error)return {ok:false,message:creating?'未能確認新增結果，請重新整理核對，避免重複建立。':'未能儲存活動，請核對最新紀錄。',uncertain:creating};id=String(saved.data);
 }else{if(!uuid.test(id)||get('confirm')!=='yes')return {ok:false,message:'請確認要處理的活動。'};const saved=await client.rpc('archive_pilot_event',{target_event:id,remove_event:mode==='archive'});if(saved.error)return {ok:false,message:'未能處理活動，請重新整理核對。'};}
 const row=await client.from('pilot_calendar_events').select('id,title,day,note,countdown,archived').eq('class_id',classId).eq('id',id).single();result={ok:true,message:row.error?'已儲存，請重新整理核對。':'已儲存。',...(row.data?{event:row.data as CalendarEvent}:{})};
 }else if(mode==='day'){
 const day=get('day'),arrangement=get('arrangement'),note=get('note').trim();if(!uuid.test(get('termId'))||!validDate(day)||!['holiday','school','default'].includes(arrangement)||note.length>120)return {ok:false,message:'請檢查日期與安排。'};
 const saved=await client.rpc('set_pilot_day',{target_term:get('termId'),target_day:day,school:arrangement==='default'?null:arrangement==='school',day_note:note});if(saved.error)return {ok:false,message:'未能儲存，日期須在學期內。'};result={ok:true,message:'當日安排已儲存。',day,override:arrangement==='default'?null:{day,is_school_day:arrangement==='school',note}};
 }else{
 if(mode!=='create'&&!uuid.test(get('termId')))return {ok:false,message:'學期資料不完整。'};
 if(mode==='activate'){
 if(get('confirm')!=='yes')return {ok:false,message:'請確認啟用學期。'};
 const guarded=process.env.PILOT_TERM_SWITCH_GUARD_ENABLED==='true';if(guarded&&!uuid.test(get('termVersion')))return {ok:false,message:'無法確認學期版本，請重新整理。'};
 const saved=guarded?await client.rpc('activate_pilot_term_checked',{target_term:get('termId'),expected_version:get('termVersion')}):await client.rpc('activate_pilot_term',{target_term:get('termId')});if(saved.error)return {ok:false,message:isVersionConflict(saved.error)?'學期已在其他分頁更新，請重新整理後再確認。':'未能啟用學期，請核對設定。'};result={ok:true,message:'學期已啟用。',termId:get('termId')};
 }else{
 const name=get('name').trim(),start=get('start'),end=get('end');if(!name||name.length>80||!validRange(start,end)||start<'2000-01-01'||end>'2100-12-31')return {ok:false,message:'請檢查名稱與日期，學期最多 367 天。'};
 if(get('initial')==='yes'){
  if(end<=start)return {ok:false,message:'結業日須晚於開學日。'};
  const prior=await client.from('pilot_terms').select('id').eq('class_id',classId).limit(1);
  if(prior.error||(mode==='create'?prior.data.length>0:prior.data[0]?.id!==get('termId')))return {ok:false,uncertain:true,message:'請重新整理核對現有學期，避免重複建立。'};
 }
 const saved=mode==='create'?await client.rpc('create_pilot_term',{target_class:classId,term_name:name,first_day:start,last_day:end}):await client.rpc('update_pilot_term',{target_term:get('termId'),term_name:name,first_day:start,last_day:end});if(saved.error)return {ok:false,message:creating?'未能確認建立結果，請重新整理核對。':'未能修改；請先還原新範圍外的放假／補課設定。',uncertain:creating};result={ok:true,message:'學期已儲存。',termId:mode==='create'?String(saved.data):get('termId')};
 }
 }
 for(const path of ['/workspace/calendar','/workspace/duty','/workspace/today','/display/calendar'])revalidatePath(path);return result;
 }catch{return {ok:false,message:'未收到結果，請重新整理核對紀錄。',uncertain:creating};}
}
