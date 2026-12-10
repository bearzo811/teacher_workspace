'use server';
import {serverClient} from '../../../lib/supabase';
import {revalidatePath} from 'next/cache';
export async function saveHomeworkException(form:FormData):Promise<{ok:boolean;message:string;version?:number}>{
 const room=String(form.get('classId')??''),assignment=String(form.get('assignmentId')??''),student=String(form.get('studentId')??''),kind=String(form.get('kind')??''),day=String(form.get('dueDay')??''),note=String(form.get('note')??''),version=Number(form.get('version'));
 if(process.env.PILOT_HOMEWORK_CHECKS_ENABLED!=='true'||![room,assignment,student].every(id=>/^[a-f0-9-]{36}$/i.test(id))||!['exempt','extended','normal'].includes(kind)||!Number.isInteger(version)||version<0||note.length>200)return {ok:false,message:'請確認學生、作業及安排內容。'};
 try{const client=await serverClient(true),auth=await client.auth.getUser();if(auth.error||auth.data.user?.app_metadata.provider!=='google')return {ok:false,message:'登入已失效，請另開分頁登入後再試。'};
 const result=await client.rpc('set_pilot_homework_exception',{target_class:room,target_assignment:assignment,target_student:student,arrangement:kind,extended_day:kind==='extended'?day:null,arrangement_note:note,expected_version:version}).abortSignal(AbortSignal.timeout(15000));
 if(result.error)return {ok:false,message:result.error.code==='PT409'?'安排已被其他畫面修改，請重新整理後核對。':/Return completed/.test(result.error.message)?'這項作業已完成，請先退回原檢核狀態，再設為免做。':'尚未確認儲存。請選晚於原期限、學期內的上課日；輸入仍保留，可重試。'};
 for(const path of ['/workspace/homework','/workspace/homework/progress','/workspace/debts','/workspace/today','/display/contact-book','/display/debts'])revalidatePath(path);
 return {ok:true,message:'個人安排已儲存。',version:Number(result.data)};
 }catch{return {ok:false,message:'儲存結果未確認，輸入仍保留，請核對後重試。'};}
}
