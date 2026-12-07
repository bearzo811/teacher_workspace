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
