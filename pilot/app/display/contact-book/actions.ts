"use server";
import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {displayClient,displayCookie} from '../../../lib/display';
import {validRoutine} from '../../../lib/routines';
export async function submitHomework(form:FormData){
 if(process.env.PILOT_DISPLAY_HOMEWORK_SUBMIT_ENABLED!=='true')redirect('/display/contact-book');
 const token=(await cookies()).get(displayCookie)?.value;if(!token)redirect('/display/pair');
 const student=String(form.get('student')??''),assignment=String(form.get('assignment')??''),request=String(form.get('request')??'');
 if(![student,assignment,request].every(id=>/^[a-f0-9-]{36}$/i.test(id)))redirect('/display/contact-book?error=input');
 const result=await displayClient().rpc('submit_pilot_display_homework',{device_token:token,target_student:student,target_assignment:assignment,request_key:request});
 revalidatePath('/display/contact-book');redirect(`/display/contact-book?student=${student}&${result.error?'error=submit':`notice=submitted&assignment=${assignment}`}`);
}
export async function completeRoutine(form:FormData){
 if(process.env.PILOT_DISPLAY_ROUTINES_ENABLED!=='true')redirect('/display/contact-book');
 const surface=form.get('surface')==='lunch'?'/display/lunch':'/display/contact-book';
 if(surface==='/display/lunch'&&process.env.PILOT_DISPLAY_LUNCH_ENABLED!=='true')redirect('/display');
 const token=(await cookies()).get(displayCookie)?.value;if(!token)redirect('/display/pair');
 const student=String(form.get('student')??''),task=String(form.get('task')??''),request=String(form.get('request')??'');
 if(surface==='/display/lunch'&&!['lunch_brushing','noon_cleaning'].includes(task))redirect('/display/lunch?error=input');
 if(![student,request].every(id=>/^[a-f0-9-]{36}$/i.test(id))||(!validRoutine(task)&&task!=='summer_homework_submitted'))redirect(`${surface}?error=input`);
 const result=await displayClient().rpc('complete_pilot_display_routine',{device_token:token,target_student:student,routine_key:task,request_key:request});
 revalidatePath('/display/contact-book');revalidatePath('/display/lunch');redirect(`${surface}?student=${student}&${result.error?'error=routine':`notice=routine&task=${task}`}`);
}

export type ContactCheckInput={kind:'routine'|'homework';student:string;target:string;request:string;day:string};
// Each item retains its original idempotency key. A partial result is never reported as all saved.
export async function updateContactChecks(inputs:ContactCheckInput[]):Promise<{target:string;ok:boolean;message?:string}[]>{
 if(!Array.isArray(inputs)||!inputs.length||inputs.length>100||inputs.some(i=>!i||i.kind!=='homework'||i.student!==inputs[0].student||i.day!==inputs[0].day)||new Set(inputs.map(i=>i.target)).size!==inputs.length)return [{target:'',ok:false,message:'項目不完整，請重新整理。'}];
 const results=[];
 for(const input of inputs){
  try{const result=await updateContactCheck(input);results.push({target:input.target,...result});}
  catch{results.push({target:input.target,ok:false,message:'尚未確認是否成功，請重試。'});break;}
 }
 return results;
}
export async function updateContactCheck(input:ContactCheckInput):Promise<{ok:true}|{ok:false;message:string}>{
 const uuid=(v:unknown)=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
 if(!input||!['routine','homework'].includes(input.kind)||!uuid(input.student)||!uuid(input.request)||input.kind==='homework'&&!uuid(input.target)||input.kind==='routine'&&!['morning_cleaning','contact_book_copied','summer_homework_submitted'].includes(input.target))return {ok:false,message:'資料不完整，請重新整理。'};
 if(process.env.PILOT_DISPLAY_CONTACT_ENABLED!=='true'||process.env[input.kind==='homework'?'PILOT_DISPLAY_HOMEWORK_SUBMIT_ENABLED':'PILOT_DISPLAY_ROUTINES_ENABLED']!=='true')return {ok:false,message:'目前未開放登記。'};
 const token=(await cookies()).get(displayCookie)?.value;if(!token)return {ok:false,message:'請老師重新配對白板。'};
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 if(input.day!==today)return {ok:false,message:'日期已更新，請重新整理。'};
 const result=await displayClient().rpc(input.kind==='homework'?'submit_pilot_display_homework':'complete_pilot_display_routine',input.kind==='homework'?{device_token:token,target_student:input.student,target_assignment:input.target,request_key:input.request}:{device_token:token,target_student:input.student,routine_key:input.target,request_key:input.request});
 if(result.error)return {ok:false,message:['23514','42501','40001','PT409'].includes(result.error.code??'')?'未能登記，請確認今天出席及應繳項目，或重新整理。':'尚未確認是否成功，請再點同一項重試。'};
 return {ok:true};
}

export async function toggleContactTask(input:ContactCheckInput&{completed:boolean;expected:boolean;revision:string|null}):Promise<{ok:true;revision:string}|{ok:false;message:string}>{
 const uuid=(v:unknown)=>typeof v==='string'&&/^[a-f0-9-]{36}$/i.test(v);
 if(!input||input.kind!=='routine'||!uuid(input.student)||!uuid(input.request)||!['morning_cleaning','contact_book_copied','summer_homework_submitted'].includes(input.target)||typeof input.completed!=='boolean'||typeof input.expected!=='boolean'||input.revision!==null&&(typeof input.revision!=='string'||!Number.isFinite(Date.parse(input.revision))))return {ok:false,message:'資料不完整，請重新整理。'};
 if(process.env.PILOT_DISPLAY_CONTACT_UNDO_ENABLED!=='true'||process.env.PILOT_DISPLAY_CONTACT_ENABLED!=='true'||process.env.PILOT_DISPLAY_ROUTINES_ENABLED!=='true')return {ok:false,message:'目前未開放取消登記。'};
 if(input.day!==new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()))return {ok:false,message:'日期已更新，請重新整理。'};
 const token=(await cookies()).get(displayCookie)?.value;if(!token)return {ok:false,message:'請老師重新配對白板。'};
 const result=await displayClient().rpc('set_pilot_display_contact_task',{device_token:token,target_student:input.student,routine_key:input.target,completed:input.completed,expected_completed:input.expected,expected_revision:input.revision,request_key:input.request});
 if(result.error)return {ok:false,message:result.error.code==='40001'?'老師或另一台白板已更新，請重新整理。':'未能確認結果，請重試或重新整理。'};
 return {ok:true,revision:result.data as string};
}
export async function undoContactHomework(input:{student:string;day:string;requests:{target:string;request:string}[]}):Promise<{target:string;ok:boolean;protected?:boolean;message?:string}[]>{
 const uuid=(v:unknown)=>typeof v==='string'&&/^[a-f0-9-]{36}$/i.test(v);
 if(!input||!uuid(input.student)||!Array.isArray(input.requests)||!input.requests.length||input.requests.length>100||input.requests.some(r=>!r||!uuid(r.target)||!uuid(r.request)))return [{target:'',ok:false,message:'資料不完整，請重新整理。'}];
 if(process.env.PILOT_DISPLAY_CONTACT_UNDO_ENABLED!=='true'||process.env.PILOT_DISPLAY_CONTACT_ENABLED!=='true'||process.env.PILOT_DISPLAY_HOMEWORK_SUBMIT_ENABLED!=='true')return [{target:'',ok:false,message:'目前未開放取消登記。'}];
 if(input.day!==new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()))return [{target:'',ok:false,message:'日期已更新，請重新整理。'}];
 const token=(await cookies()).get(displayCookie)?.value;if(!token)return [{target:'',ok:false,message:'請老師重新配對白板。'}];
 const results=[];for(const r of input.requests){try{const result=await displayClient().rpc('undo_pilot_display_homework',{device_token:token,target_student:input.student,submission_request:r.request});results.push({target:r.target,ok:!result.error&&result.data==='missing',protected:!result.error&&result.data!=='missing',message:result.error?'未能確認取消結果，請重試。':undefined});}catch{results.push({target:r.target,ok:false,message:'未能確認取消結果，請重試。'});break;}}
 return results;
}
