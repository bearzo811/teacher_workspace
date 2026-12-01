'use server';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {serverClient} from '../../../../lib/supabase';
import {isVersionConflict} from '../../../../lib/version-conflict';
export async function manageMakeup(form:FormData){
 if(process.env.PILOT_DUTY_MAKEUPS_ENABLED!=='true')redirect('/workspace/duty');
 const value=(key:string)=>String(form.get(key)??''),uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
 const action=value('action'),version=Number(value('version')),note=value('note').trim(),assignment=value('assignment');
 if(!['class','makeup','request'].every(key=>uuid.test(value(key)))||!['schedule','complete','waive'].includes(action)||!Number.isSafeInteger(version)||version<1||!note||note.length>200||form.get('confirm')!=='yes'||(action==='schedule'?!uuid.test(assignment):!!assignment))redirect('/workspace/duty/makeups?error=input');
 const client=await serverClient(true),{data:{user},error}=await client.auth.getUser();if(error||!user)redirect('/login');
 const result=await client.rpc('manage_pilot_duty_makeup',{target_class:value('class'),target_makeup:value('makeup'),expected_version:version,makeup_action:action,target_assignment:assignment||null,request_key:value('request'),action_note:note});
 revalidatePath('/workspace/duty');revalidatePath('/workspace/duty/makeups');revalidatePath('/display/lunch');
 redirect(`/workspace/duty/makeups?${result.error?`error=${isVersionConflict(result.error)?'changed':'save'}`:'notice=saved'}`);
}
