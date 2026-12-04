'use server';
import {revalidatePath} from 'next/cache';
import {serverClient} from '../../../../lib/supabase';
import {shopInteger} from '../../../../lib/shop';
export type ShopSettingsResult={ok:boolean;message:string;settings?:{is_open:boolean;version:number}};
export async function saveShopSettingsReview(form:FormData):Promise<ShopSettingsResult>{
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true'||process.env.PILOT_PURCHASE_ENGINE_ENABLED!=='true')return {ok:false,message:'商店設定尚未開放。'};
 const classroom=String(form.get('classId')??''),mode=String(form.get('mode')??''),version=shopInteger(form.get('version'),0,1000000);
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(classroom)||!['open','close'].includes(mode)||version===null||form.get('confirm')!=='yes')return {ok:false,message:'請重新確認商店設定。'};
 try{const client=await serverClient(true),auth=await client.auth.getUser();if(auth.error||auth.data.user?.app_metadata.provider!=='google')return {ok:false,message:'請另開分頁重新登入。'};
 const result=await client.rpc('configure_pilot_shop',{target_class:classroom,open_shop:mode==='open',expected_version:version});if(result.error)return {ok:false,message:'未能儲存，請確認獎勵規則或重新整理最新設定。'};
 for(const path of ['/workspace/shop/settings','/workspace/shop','/display/shop'])revalidatePath(path);
 const settings=await client.from('pilot_shop_settings').select('is_open,version').eq('class_id',classroom).maybeSingle();return {ok:true,message:settings.error?'已儲存，請重新整理核對。':mode==='open'?'商店已開放。':'商店已關閉。',...(settings.data?{settings:settings.data}:{})};
 }catch{return {ok:false,message:'未收到結果，請重新整理核對。'};}
}
