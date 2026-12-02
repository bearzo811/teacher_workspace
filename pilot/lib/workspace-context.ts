import {cache} from 'react';
import {redirect} from 'next/navigation';
import {serverClient} from './supabase';
/** Per-render memoization only; no cross-user or shared cache. */
export const workspaceContext=cache(async()=>{
 let client;try{client=await serverClient();}catch{redirect('/login?error=unavailable');}
 const auth=await client.auth.getUser();
 if(auth.error||!auth.data.user||auth.data.user.app_metadata.provider!=='google')redirect('/login');
 const classes=await client.from('pilot_classes').select('id,name,enabled_modules,modules_configured_at').is('deleted_at',null).limit(1);
 return {client,user:auth.data.user,classroom:classes.data?.[0] as {id:string;name:string;enabled_modules:string[];modules_configured_at:string|null}|undefined,classError:classes.error};
});
