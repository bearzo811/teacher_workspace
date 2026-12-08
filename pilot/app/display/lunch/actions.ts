"use server";
import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {displayClient,displayCookie} from '../../../lib/display';
export async function setLunchTask(form:FormData){
 if(process.env.PILOT_DISPLAY_ROUTINES_ENABLED!=='true'||process.env.PILOT_DISPLAY_LUNCH_TOGGLE_ENABLED!=='true')redirect('/display/lunch?error=unavailable');
 const token=(await cookies()).get(displayCookie)?.value;if(!token)redirect('/display/pair');
 const student=String(form.get('student')??''),task=String(form.get('task')??''),request=String(form.get('request')??''),state=String(form.get('completed')??''),expected=String(form.get('expected')??'');
 const uuid=(v:string)=>/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
 if(!uuid(student)||!uuid(request)||!['lunch_brushing','noon_cleaning'].includes(task)||!['true','false'].includes(state)||!['true','false'].includes(expected))redirect('/display/lunch?error=input');
 const result=await displayClient().rpc('set_pilot_display_lunch_task',{device_token:token,target_student:student,routine_key:task,completed:state==='true',expected_completed:expected==='true',request_key:request});
 for(const path of ['/display/lunch','/display/contact-book','/display/students','/display/debts','/workspace/routines','/workspace/duty/covers'])revalidatePath(path);
 redirect(`/display/lunch?student=${student}&task=${task}&${result.error?'error=changed':`notice=${state==='true'?'routine':'undone'}`}`);
}

export type LunchTaskInput={student:string;task:string;request:string;completed:boolean;expected:boolean;day:string};
export type LunchTaskResult={ok:true;completed:boolean}|{ok:false;message:string;uncertain?:boolean};
/** Return the committed result to the existing screen; no navigation/loading boundary. */
export async function updateLunchTask(input:LunchTaskInput):Promise<LunchTaskResult>{
 if(process.env.PILOT_DISPLAY_LUNCH_ENABLED!=='true'||process.env.PILOT_DISPLAY_ROUTINES_ENABLED!=='true')return {ok:false,message:'目前未開放午餐勾選。'};
 const token=(await cookies()).get(displayCookie)?.value;
 if(!token)return {ok:false,message:'白板授權已失效，請老師重新配對。'};
 const uuid=(v:unknown)=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
 if(!input||!uuid(input.student)||!uuid(input.request)||!['lunch_brushing','noon_cleaning'].includes(input.task)||typeof input.completed!=='boolean'||typeof input.expected!=='boolean')return {ok:false,message:'資料不完整，請重新整理。'};
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 if(input.day!==today)return {ok:false,message:'日期已更新，請重新整理後再勾選。'};
 const toggle=process.env.PILOT_DISPLAY_LUNCH_TOGGLE_ENABLED==='true';
 if(!toggle&&!input.completed)return {ok:false,message:'目前未開放取消，請老師協助。'};
 const args=toggle?{device_token:token,target_student:input.student,routine_key:input.task,completed:input.completed,expected_completed:input.expected,request_key:input.request}:{device_token:token,target_student:input.student,routine_key:input.task,request_key:input.request};
 const result=await displayClient().rpc(toggle?'set_pilot_display_lunch_task':'complete_pilot_display_routine',args);
 if(result.error){const uncertain=!['23514','42501','40001','PT409','22023'].includes(result.error.code??'');return {ok:false,uncertain,message:uncertain?'尚未確認是否成功，請再點同一格重試。':'未能儲存，資料可能已變更或今天請假，請重新整理確認。'};}
 // All affected routes are force-dynamic. Their next navigation reads the committed records.
 // Do not revalidate/redirect this page: that would replace the student's current screen.
 return {ok:true,completed:input.completed};
}
