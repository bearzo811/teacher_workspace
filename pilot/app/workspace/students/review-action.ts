'use server';
import {revalidatePath} from 'next/cache';
import {serverClient} from '../../../lib/supabase';
import type {RosterStudent} from '../../../lib/roster-review';
export type RosterResult={ok:boolean;message:string;student?:RosterStudent;uncertain?:boolean};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function saveRosterReview(form:FormData):Promise<RosterResult>{
 const get=(key:string)=>String(form.get(key)??''),mode=get('mode'),classId=get('classId');
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true'||mode!=='add'&&process.env.PILOT_ROSTER_MANAGEMENT_ENABLED!=='true')return {ok:false,message:'名冊管理尚未開放。'};
 if(!uuid.test(classId)||!['add','update','archive','restore'].includes(mode)||mode!=='add'&&!uuid.test(get('studentId')))return {ok:false,message:'學生資料不完整，請重新整理。'};
 if(mode==='archive'&&get('confirm')!=='yes')return {ok:false,message:'請確認移除學生。'};
 const seat=Number(get('seat')),name=get('name').trim();if(['add','update'].includes(mode)&&(!/^\d{1,2}$/.test(get('seat'))||!Number.isInteger(seat)||seat<1||seat>99||!name||name.length>80))return {ok:false,message:'請填寫姓名與 1～99 的座號。'};
 try{const client=await serverClient(true),auth=await client.auth.getUser();if(auth.error||auth.data.user?.app_metadata.provider!=='google')return {ok:false,message:'請另開分頁重新登入。'};
 let id=get('studentId');if(mode!=='add'){const current=await client.from('pilot_students').select('id').eq('class_id',classId).eq('id',id).single();if(current.error)return {ok:false,message:'找不到此班學生，請重新整理。'};}
 const saved=mode==='add'?await client.rpc('add_pilot_student',{target_class:classId,student_seat:seat,student_name:name}):mode==='update'?await client.rpc('update_pilot_student',{target_student:id,student_seat:seat,student_name:name}):mode==='archive'?await client.rpc('archive_pilot_student',{target_student:id}):await client.rpc('restore_pilot_student',{target_student:id});
 if(saved.error)return {ok:false,message:mode==='restore'?'無法復原，請確認座號未被使用、名冊未滿 15 人。':mode==='archive'?'未能確認移除結果，請重新整理核對。':mode==='add'?'未能確認新增結果，請核對座號、姓名與名冊人數。':'未能修改，請確認座號未重複，或重新整理核對。',uncertain:mode==='add'};
 if(mode==='add')id=String(saved.data);revalidatePath('/workspace','layout');
 const result=await client.from('pilot_students').select('id,seat,name,deleted_at').eq('class_id',classId).eq('id',id).single();return {ok:true,message:result.error?'已儲存，請重新整理核對。':'已儲存。',...(result.data?{student:result.data as RosterStudent}:{})};
 }catch{return {ok:false,message:'未收到結果，請重新整理核對名冊。',uncertain:mode==='add'};}
}
