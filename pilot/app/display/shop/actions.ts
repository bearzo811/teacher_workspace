"use server";
import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {displayClient,displayCookie} from '../../../lib/display';
import {shopInteger} from '../../../lib/shop';
export async function buyDisplayReward(form:FormData){
 if(process.env.PILOT_DISPLAY_SHOP_ENABLED!=='true')redirect('/display');
 const token=(await cookies()).get(displayCookie)?.value;if(!token)redirect('/display/pair');
 const student=String(form.get('student')??''),item=String(form.get('item')??''),request=String(form.get('request')??'');
 const offer=shopInteger(form.get('offer'),1,1000000),price=shopInteger(form.get('price'),0,10000);
 if(![student,item,request].every(id=>/^[a-f0-9-]{36}$/i.test(id))||offer===null||price===null)redirect('/display/shop?error=input');
 const result=await displayClient().rpc('buy_pilot_display_reward',{device_token:token,target_student:student,target_item:item,request_key:request,expected_offer:offer,expected_price:price});
 revalidatePath('/display/shop');redirect(`/display/shop?student=${student}&${result.error?'error=purchase':'notice=purchased'}`);
}

/** Inline result, preserving the caller's durable idempotency key after transport failures. */
export async function purchaseDisplayReward(input:import('../../../lib/commerce-request').CommerceIntent):Promise<import('../../../lib/commerce-request').CommerceResult>{
 const {validCommerceIntent,commerceError,commerceUuid}=await import('../../../lib/commerce-request');
 if(process.env.PILOT_DISPLAY_SHOP_ENABLED!=='true')return {ok:false,message:'商店尚未開放。'};
 if(!validCommerceIntent(input)||input.kind!=='purchase')return {ok:false,message:'交易資料不完整，請重新整理。'};
 try{
 const token=(await cookies()).get(displayCookie)?.value;if(!token)return {ok:false,message:'白板授權已失效，請老師重新配對。'};
 const result=await displayClient().rpc('buy_pilot_display_reward',{device_token:token,target_student:input.student,target_item:input.resource,request_key:input.request,expected_offer:input.offer,expected_price:input.price});
 if(result.error)return commerceError(result.error);if(!commerceUuid(result.data))return {ok:false,message:'結果尚未確認，請按同一按鈕重試。'};return {ok:true};
 }catch{return {ok:false,message:'結果尚未確認，請按同一按鈕重試；不會另建一筆交易。'};}
}
