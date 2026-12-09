"use server";
import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {displayClient,displayCookie} from '../../../lib/display';
import {shopInteger} from '../../../lib/shop';
export async function requestRewardUse(form:FormData){
 if(process.env.PILOT_DISPLAY_BACKPACK_ENABLED!=='true')redirect('/display');
 const token=(await cookies()).get(displayCookie)?.value;if(!token)redirect('/display/pair');
 const student=String(form.get('student')??''),reward=String(form.get('reward')??''),request=String(form.get('request')??''),version=shopInteger(form.get('version'),1,1000000),page=shopInteger(form.get('page'),1,20);
 if(![student,reward,request].every(id=>/^[a-f0-9-]{36}$/i.test(id))||version===null||page===null)redirect('/display/backpack?error=input');
 const result=await displayClient().rpc('request_pilot_display_reward',{device_token:token,target_student:student,target_reward:reward,request_key:request,expected_version:version});
 revalidatePath('/display/backpack');redirect(`/display/backpack?student=${student}&page=${page}&${result.error?'error=request':`notice=requested&reward=${reward}`}`);
}

export async function requestDisplayRewardUse(input:import('../../../lib/commerce-request').CommerceIntent):Promise<import('../../../lib/commerce-request').CommerceResult>{
 const {validCommerceIntent,commerceError}=await import('../../../lib/commerce-request');
 if(process.env.PILOT_DISPLAY_BACKPACK_ENABLED!=='true')return {ok:false,message:'背包尚未開放。'};
 if(!validCommerceIntent(input)||input.kind!=='use')return {ok:false,message:'獎品資料不完整，請重新整理。'};
 try{
 const token=(await cookies()).get(displayCookie)?.value;if(!token)return {ok:false,message:'白板授權已失效，請老師重新配對。'};
 const result=await displayClient().rpc('request_pilot_display_reward',{device_token:token,target_student:input.student,target_reward:input.resource,request_key:input.request,expected_version:input.version});
 if(result.error)return commerceError(result.error);return {ok:true};
 }catch{return {ok:false,message:'結果尚未確認，請按同一按鈕重試；不會另建一筆交易。'};}
}
