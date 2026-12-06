'use server';
import {revalidatePath} from 'next/cache';
import {serverClient} from '../../../lib/supabase';
import {validateModules} from '../../../lib/modules';
import {changeFeature,featureCatalog,availableFeatures,type FeatureId} from '../../../lib/module-catalog';
export async function changeFeatureSelection(classId:string,id:FeatureId,add:boolean,expected:string[]){
 if(add&&!availableFeatures(process.env).includes(id))return {ok:false,message:'這項功能目前尚未開放。'};
 if(process.env.PILOT_PROGRESSIVE_MODULES_ENABLED!=='true'||!featureCatalog.some(row=>row.id===id)||id==='contact'||validateModules(expected)===null)return {ok:false,message:'功能尚未開放。'};
 try{const client=await serverClient(true),auth=await client.auth.getUser();if(auth.error||auth.data.user?.app_metadata.provider!=='google')return {ok:false,message:'請重新登入後再試。'};
 const result=await client.rpc('configure_pilot_features',{target_class:classId,selected_modules:changeFeature(expected,id,add),expected_modules:expected});if(result.error)return {ok:false,message:'未能確認結果，請重新整理核對；可能有其他分頁更新。',uncertain:true};
 revalidatePath('/workspace','layout');return {ok:true,message:add?'已加入，可以接著設定。':'已關閉，原資料保留。'};
 }catch{return {ok:false,message:'未收到結果，請重新整理核對。',uncertain:true};}
}
