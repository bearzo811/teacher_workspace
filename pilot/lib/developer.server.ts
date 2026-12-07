import 'server-only';
import {notFound,redirect} from 'next/navigation';
import {serverClient} from './supabase';
export async function developerClient(writable=false){
 if(process.env.PILOT_DEVELOPER_CONSOLE_ENABLED!=='true')notFound();
 const client=await serverClient(writable),auth=await client.auth.getUser();
 if(auth.error||!auth.data.user||auth.data.user.app_metadata.provider!=='google')redirect('/login');
 const access=await client.rpc('is_pilot_developer');
 if(access.error||access.data!==true)notFound();
 return client;
}
