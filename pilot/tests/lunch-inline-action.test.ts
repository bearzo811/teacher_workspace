import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
const require=createRequire(import.meta.url);
test('inline lunch action returns committed results without redirect, blocks stale dates, identifies uncertain responses',async()=>{
 const paths=['next/headers','next/navigation','next/cache','../lib/display'].map(p=>require.resolve(p)),original=paths.map(p=>require.cache[p]);
 const env=['PILOT_DISPLAY_LUNCH_ENABLED','PILOT_DISPLAY_ROUTINES_ENABLED','PILOT_DISPLAY_LUNCH_TOGGLE_ENABLED','PILOT_DISPLAY_CONTACT_ENABLED','PILOT_DISPLAY_HOMEWORK_SUBMIT_ENABLED'] as const,old=env.map(k=>process.env[k]);
 let error:unknown=null,calls=0,last:unknown;
 const exports=[{cookies:async()=>({get:()=>({value:'fixture-device'})})},{redirect:()=>{throw new Error('Unexpected full-page navigation');}},{revalidatePath:()=>{throw new Error('Unexpected current-page refresh');}},{displayCookie:'fixture',displayClient:()=>({rpc:async(name:string,args:unknown)=>{calls++;last={name,args};return {error};}})}];
 paths.forEach((path,i)=>{require.cache[path]={exports:exports[i]} as NodeModule;});
 try{
 env.forEach(k=>{process.env[k]='true';});
 const {updateLunchTask}=require('../app/display/lunch/actions');
 const input={student:randomUUID(),task:'lunch_brushing',request:randomUUID(),completed:false,expected:true,day:new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())};
 assert.deepEqual(await updateLunchTask(input),{ok:true,completed:false});assert.equal(calls,1);assert.deepEqual(last,{name:'set_pilot_display_lunch_task',args:{device_token:'fixture-device',target_student:input.student,routine_key:input.task,completed:false,expected_completed:true,request_key:input.request}});
 assert.equal((await updateLunchTask({...input,day:'2020-01-01'})).ok,false);assert.equal(calls,1,'stale day does not write');
 error={code:'40001'};assert.equal((await updateLunchTask(input)).uncertain,false);
 error={code:'',message:'Failed to fetch'};assert.equal((await updateLunchTask(input)).uncertain,true,'same request must be retained for retry after a lost response');
 error=null;const {updateContactCheck}=require('../app/display/contact-book/actions');
 const homework={kind:'homework',student:input.student,target:randomUUID(),request:randomUUID(),day:input.day};
 assert.deepEqual(await updateContactCheck(homework),{ok:true});
 const baseline=calls;assert.equal((await updateContactCheck({...homework,kind:'routine',target:'noon_cleaning'})).ok,false);assert.equal(calls,baseline,'contact action cannot write lunch tasks');
 assert.equal((await updateContactCheck({...homework,day:'2020-01-01'})).ok,false);assert.equal(calls,baseline,'contact stale day does not write');
 process.env.PILOT_DISPLAY_LUNCH_TOGGLE_ENABLED='false';const before=calls;assert.equal((await updateLunchTask(input)).ok,false);assert.equal(calls,before,'closed cancellation flag cannot be bypassed');
 }finally{paths.forEach((p,i)=>{if(original[i])require.cache[p]=original[i];else delete require.cache[p];});env.forEach((key,i)=>{if(old[i]===undefined)delete process.env[key];else process.env[key]=old[i];});}
});
