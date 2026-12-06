'use server';
import {revalidatePath} from 'next/cache';
import {workspaceContext} from '../../../../lib/workspace-context';
import {moduleSetup} from '../../../../lib/module-setup';
import {featureCatalog,availableFeatures} from '../../../../lib/module-catalog';
import {nextContactAssignmentSetup,nextSetupKey,setupFormValues,maximumPassportWeek,type SetupTerm} from '../../../../lib/feature-setup';
import {defaultRewardRules} from '../../../../lib/reward-rules';
import {moduleEnabled} from '../../../../lib/modules';
import {saveCalendarReview} from '../../calendar/review-action';
import {saveWorkbookReview} from '../../workbooks/review-action';
import {serverClient} from '../../../../lib/supabase';
export async function saveFeatureSetup(form:FormData):Promise<{ok:boolean;message:string;uncertain?:boolean}>{
 if(process.env.PILOT_PROGRESSIVE_MODULES_ENABLED!=='true')return {ok:false,message:'逐步設定尚未開放。'};
 const id=String(form.get('feature')),feature=featureCatalog.find(row=>row.id===id);if(!feature||!availableFeatures(process.env).includes(feature.id))return {ok:false,message:'找不到可設定的功能。'};
 let writing=false;
 try{const {classroom,classError}=await workspaceContext();if(classError||!classroom||!moduleEnabled(classroom.enabled_modules,feature.id))return {ok:false,message:'功能尚未加入，請重新整理。'};
 const client=await serverClient(true),setup=await moduleSetup(),assignment=feature.id==='contact'&&form.get('task')==='assignment',step=assignment?nextContactAssignmentSetup(setup.facts):nextSetupKey(feature.id,setup.facts);if(setup.error||!step||step!==form.get('step'))return {ok:false,message:'設定進度已更新，請重新整理後繼續。'};
 const term=await client.from('pilot_terms').select('id,name,start_date,end_date,active').eq('class_id',classroom.id).eq('active',true).maybeSingle();if(term.error)return {ok:false,message:'學期無法載入，請稍後再試。'};
 const values=setupFormValues(step,form,maximumPassportWeek(term.data as SetupTerm|null));if(!values)return {ok:false,message:step==='passport'?'請檢查名稱與週次範圍。':'請確認必填欄位與日期。'};
 const data=new FormData();data.set('classId',classroom.id);for(const [key,value]of Object.entries(values))data.set(key,String(value));
 if(step==='term'){
 const previous=await client.from('pilot_terms').select('id',{count:'exact',head:true}).eq('class_id',classroom.id);if(previous.error||previous.count!==0)return {ok:false,message:'已有學期資料，請前往行事曆選擇啟用學期。'};
 data.set('mode','create');const result=await saveCalendarReview(data);if(result.ok)revalidatePath('/workspace','layout');return result;
 }
 if(step==='workbook'){data.set('mode','save');const result=await saveWorkbookReview(data);if(result.ok)revalidatePath('/workspace','layout');return result;}
 if(step==='passport'){
 if(!term.data)return {ok:false,message:'請先建立並啟用學期。'};writing=true;const result=await client.rpc('create_pilot_passport',{target_class:classroom.id,target_term:term.data.id,passport_name:values.name,start_week:values.first,end_week:values.last});if(result.error)return {ok:false,message:'未能確認建立結果，請重新整理核對，不要重複新增。',uncertain:true};
 }else if(step==='rules'){
 if(process.env.PILOT_REWARD_RULES_ENABLED!=='true')return {ok:false,message:'獎勵設定尚未開放。'};
 writing=true;const result=await client.rpc('save_pilot_reward_rules',{target_class:classroom.id,target_rules:{...defaultRewardRules,...(!moduleEnabled(classroom.enabled_modules,'levels')?{routine_xp:0}:{})},expected_version:0});if(result.error)return {ok:false,message:'未能確認儲存結果，請重新整理核對。',uncertain:true};
 }else return {ok:false,message:'請使用對應的設定頁面。'};
 revalidatePath('/workspace','layout');
 for(const path of ['/workspace/features','/workspace/rewards/rules','/workspace/passports'])revalidatePath(path);return {ok:true,message:'已儲存'};
 }catch{return {ok:false,message:writing?'未收到結果，請重新整理核對，不要重複新增。':'設定暫時無法完成，請重新整理。',uncertain:writing};}
}
