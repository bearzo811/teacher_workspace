import 'server-only';
import {redirect} from 'next/navigation';
import {serverClient} from './supabase';
export async function developerClient(writable=false){
 if(process.env.PILOT_DEVELOPER_CONSOLE_ENABLED!=='true')redirect('/developer/access?reason=disabled');
 const client=await serverClient(writable),auth=await client.auth.getUser();
 if(auth.error||!auth.data.user||auth.data.user.app_metadata.provider!=='google')redirect('/developer/access');
 const access=await client.rpc('is_pilot_developer');
 if(access.error)redirect('/developer/access?reason=unavailable');
 if(access.data!==true)redirect('/developer/access?reason=denied');
 return client;
}
