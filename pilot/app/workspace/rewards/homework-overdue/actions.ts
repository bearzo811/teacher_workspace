"use server";
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {serverClient} from '../../../../lib/supabase';
export async function configureHomeworkOverdue(form:FormData){
 if(process.env.PILOT_HOMEWORK_OVERDUE_ENABLED!=='true')redirect('/workspace');
 const client=await serverClient(true),{data:{user},error}=await client.auth.getUser();if(error||!user||user.app_metadata.provider!=='google')redirect('/login');
 const classroom=String(form.get('classId')??'');if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(classroom)||form.get('confirm')!=='yes')redirect('/workspace/rewards/homework-overdue?error=input');
 const result=await client.rpc('configure_pilot_homework_overdue',{target_class:classroom,is_enabled:form.get('enabled')==='yes'});
 revalidatePath('/workspace/rewards/homework-overdue');redirect(`/workspace/rewards/homework-overdue?${result.error?'error=save':'notice=saved'}`);
}
