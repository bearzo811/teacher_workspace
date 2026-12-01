'use server';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {serverClient} from '../../../lib/supabase';
export async function manageErasure(form:FormData){
 if(process.env.PILOT_DATA_LIFECYCLE_ENABLED!=='true')redirect('/workspace');
 const value=(key:string)=>String(form.get(key)??''),uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i,mode=value('action');
 if(!uuid.test(value('request'))||form.get('confirm')!=='yes'||!['class','account','restore'].includes(mode))redirect('/workspace/privacy?error=input');
 const client=await serverClient(true),{data:{user},error}=await client.auth.getUser();if(error||!user)redirect('/login');
 let result;
 if(mode==='restore'){
  if(!uuid.test(value('target')))redirect('/workspace/privacy?error=input');
  result=await client.rpc('restore_pilot_erasure',{target_request:value('target'),request_key:value('request')});
 }else{
  const note=value('note').trim(),confirmation=value('confirmation');
  if(!note||note.length>200||(mode==='class'&&!uuid.test(value('class')))||confirmation!==(mode==='account'?'刪除帳號':'刪除班級'))redirect('/workspace/privacy?error=input');
  result=await client.rpc('request_pilot_erasure',{target_class:mode==='class'?value('class'):null,request_key:value('request'),confirmation,action_note:note});
 }
 revalidatePath('/workspace','layout');revalidatePath('/display','layout');
 redirect(`/workspace/privacy?${result.error?'error=save':'notice=saved'}`);
}
