import 'server-only';
import {redirect} from 'next/navigation';
import {cookies} from 'next/headers';
import {serverClient} from './supabase';
import {PILOT_SITE_URL} from './config';
import {LOGIN_INTENT_COOKIE,type LoginIntent} from './login-intent';
export async function startGoogleLogin(intent:LoginIntent){
 let url:string|undefined;
 try{
  const jar=await cookies();
  jar.set(LOGIN_INTENT_COOKIE,intent,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:600});
  const client=await serverClient(true),result=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:`${PILOT_SITE_URL}/auth/callback`,queryParams:{prompt:'select_account'}}});
  if(!result.error)url=result.data.url??undefined;
 }catch{/* Keep provider errors, credentials and configuration private. */}
 if(!url)redirect(intent==='developer'?'/developer/access?error=login':'/login?error=unavailable');
 redirect(url);
}
