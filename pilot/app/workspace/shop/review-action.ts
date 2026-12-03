'use server';
import {revalidatePath} from 'next/cache';
import {serverClient} from '../../../lib/supabase';
import {shopInteger,validShopKind,shopLimits} from '../../../lib/shop';
import type {ShopItem} from './fields';
export type ProductResult={ok:boolean;message:string;item?:ShopItem};
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export async function saveProductReview(form:FormData):Promise<ProductResult>{
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true'||process.env.PILOT_SHOP_CATALOG_ENABLED!=='true')return {ok:false,message:'商品管理尚未開放。'};
 const get=(key:string)=>String(form.get(key)??''),classId=get('classId'),itemId=get('itemId'),request=get('requestId'),mode=get('mode'),version=shopInteger(get('version'),0,1000000);
 if(!uuid.test(classId)||(itemId&&!uuid.test(itemId))||version===null||!['save','archive','restore'].includes(mode))return {ok:false,message:'資料不完整，請重新整理。'};
 try{const client=await serverClient(true),auth=await client.auth.getUser();if(auth.error||auth.data.user?.app_metadata.provider!=='google')return {ok:false,message:'請另開分頁重新登入。'};
 let id=itemId;
 if(mode==='save'){
 const name=get('name').trim(),icon=get('icon').trim(),kind=get('kind'),description=get('description').trim(),price=shopInteger(get('price'),0,shopLimits.price),level=shopInteger(get('minLevel'),1,shopLimits.minLevel),stock=shopInteger(get('stock'),-1,shopLimits.stock);
 if(!uuid.test(request)||!name||name.length>80||!icon||icon.length>20||!validShopKind(kind)||description.length>1000||price===null||level===null||stock===null)return {ok:false,message:'請檢查名稱、價格、等級與數量。'};
 const result=await client.rpc('save_pilot_shop_item',{target_class:classId,target_item:itemId||null,request_key:request,expected_version:version,product_name:name,product_icon:icon,product_kind:kind,product_description:description,product_price:price,product_min_level:level,product_stock:stock});
 if(result.error)return {ok:false,message:'未能確認結果，請核對商品名稱與最新紀錄。'};id=String(result.data);
 }else{
 if(!itemId||version<1||get('confirm')!=='yes')return {ok:false,message:'請確認要處理的商品。'};
 const result=await client.rpc('archive_pilot_shop_item',{target_class:classId,target_item:itemId,stop_using:mode==='archive',expected_version:version});if(result.error)return {ok:false,message:'商品已變動或同名商品仍上架，請重新整理。'};
 }
 for(const path of ['/workspace/shop','/display/shop'])revalidatePath(path);
 const item=await client.from('pilot_shop_items').select('id,name,icon,kind,description,price,min_level,stock,archived,version').eq('class_id',classId).eq('id',id).single();
 return {ok:true,message:item.error?'已儲存，請重新整理核對。':'已儲存。',...(item.data?{item:item.data as ShopItem}:{})};
 }catch{return {ok:false,message:'未收到結果，請核對紀錄後再試。'};}
}
