'use server';
import {revalidatePath} from 'next/cache';
import {serverClient} from '../../../lib/supabase';
import {validateModules} from '../../../lib/modules';
import type {SettingsClass} from '../../../lib/settings-review';
export type SettingsResult={ok:boolean;message:string;classroom?:SettingsClass;uncertain?:boolean};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function saveSettingsReview(form:FormData):Promise<SettingsResult>{
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return {ok:false,message:'新版設定尚未開放。'};
 const get=(key:string)=>String(form.get(key)??''),mode=get('mode'),name=get('name').trim(),selected=validateModules(form.get('basic')==='yes'&&process.env.PILOT_PROGRESSIVE_MODULES_ENABLED==='true'?['contact']:form.getAll('modules'));
 if(mode==='modules'&&process.env.PILOT_PROGRESSIVE_MODULES_ENABLED==='true')return {ok:false,message:'請重新整理，改由「加入功能」逐項管理。'};
 if(!['create','rename','modules'].includes(mode)||mode!=='create'&&!uuid.test(get('classId')))return {ok:false,message:'班級資料不完整，請重新整理。'};
 if(mode==='rename'&&process.env.PILOT_ROSTER_MANAGEMENT_ENABLED!=='true'||mode==='modules'&&process.env.PILOT_MODULE_SELECTION_ENABLED!=='true')return {ok:false,message:'這項設定尚未開放。'};
 if((mode==='create'||mode==='rename')&&(!name||name.length>80)||selected===null)return {ok:false,message:'請檢查班名與功能選擇。'};
 try{const client=await serverClient(true),auth=await client.auth.getUser();if(auth.error||auth.data.user?.app_metadata.provider!=='google')return {ok:false,message:'請另開分頁重新登入。'};
 let classId=get('classId');const saved=mode==='create'?(process.env.PILOT_MODULE_SELECTION_ENABLED==='true'?await client.rpc('create_pilot_class_with_modules',{class_name:name,selected_modules:selected}):await client.rpc('create_pilot_class',{class_name:name})):mode==='rename'?await client.rpc('rename_pilot_class',{target_class:classId,class_name:name}):await client.rpc('configure_pilot_modules',{target_class:classId,selected_modules:selected});
 if(saved.error)return {ok:false,message:mode==='create'?'未能確認建立結果，請重新整理核對；每人限一個使用中班級。':'未能儲存，請重新整理核對班級狀態。',uncertain:mode==='create'};
 if(mode==='create')classId=String(saved.data);revalidatePath('/workspace','layout');
 const row=await client.from('pilot_classes').select('id,name,enabled_modules,modules_configured_at').eq('id',classId).is('deleted_at',null).single();return {ok:true,message:row.error?'已儲存，請重新整理核對。':'設定已儲存。',...(row.data?{classroom:row.data as SettingsClass}:{}),uncertain:!!row.error};
 }catch{return {ok:false,message:'未收到結果，請重新整理核對。',uncertain:mode==='create'};}
}
