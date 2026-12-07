"use server";
import {headers} from 'next/headers';
import {normalizePairingCode} from '../../../lib/pairing-code';
import {pairingGateway} from '../../../lib/pairing-gateway.server';
import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {displayClient,displayCookie} from '../../../lib/display';
export async function pairDisplay(_state:{error?:string},form:FormData):Promise<{error?:string}>{
 if(process.env.PILOT_DISPLAY_PAIRING_ENABLED!=='true')return {error:'白板配對尚未開放。'};
 const input=String(form.get('code')??'').slice(0,100);
 const shortCode=process.env.PILOT_SHORT_PAIRING_ENABLED==='true',code=shortCode?normalizePairingCode(input):input.trim().toLowerCase();
 if(!code||!(shortCode?/^[0-9]{6}$/:/^[a-f0-9]{32}$/).test(code))return {error:shortCode?'請輸入老師提供的六位數配對碼。':'請貼上完整的配對碼。'};
 let result;
 try{if(shortCode){const gateway=pairingGateway(await headers());result=await gateway.client.rpc('pair_pilot_display_short',{pairing_code:code,client_hash:gateway.clientHash});}else result=await displayClient().rpc('pair_pilot_display',{pairing_code:code});}catch{return {error:'配對服務暫時無法連線，請稍後再試。'};}
 if(result.data?.error==='limited')return {error:result.data.retry_after<=60?'目前嘗試次數較多，請等 1 分鐘後再試。':'連續輸入錯誤，請等 10 分鐘後再試，並向老師確認最新配對碼。'};
 if(result.error||!/^[a-f0-9]{64}$/.test(result.data?.token??''))return {error:'配對碼無效、已使用或已到期，請老師重新建立。'};
 (await cookies()).set(displayCookie,result.data.token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/display',maxAge:90*24*60*60});
 redirect('/display');
}
