'use server';
import {revalidatePath} from 'next/cache';
import {serverClient} from '../../../../lib/supabase';
import {validRewardRules} from '../../../../lib/reward-rules';
import {groupRulePatch,rewardGroups} from '../../../../lib/reward-settings';
import {moduleEnabled} from '../../../../lib/modules';
import {rewardAdjustment} from '../../../../lib/rewards';
export type RuleResult={ok:boolean;message:string;uncertain?:boolean};
export async function saveRuleSection(form:FormData):Promise<RuleResult>{
 const get=(key:string)=>String(form.get(key)??''),group=rewardGroups.find(row=>row.id===get('group')),mode=get('mode');
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true'||process.env.PILOT_REWARD_RULES_ENABLED!=='true'||!group||!['values','switch'].includes(mode)||!/^\d{1,4}$/.test(get('version'))||!/^[a-f0-9-]{36}$/i.test(get('classId')))return {ok:false,message:'設定無效，請重新整理。'};
 let writing=false;
 try{
 const client=await serverClient(true),auth=await client.auth.getUser();if(auth.error||auth.data.user?.app_metadata.provider!=='google')return {ok:false,message:'請重新登入後再試。'};
 const room=await client.from('pilot_classes').select('id,enabled_modules').eq('id',get('classId')).single();
 if(room.error||!moduleEnabled(room.data?.enabled_modules,'rewards')||('module' in group&&!moduleEnabled(room.data?.enabled_modules,group.module)))return {ok:false,message:'班級功能未開啟，請重新整理核對。'};
 const current=await client.from('pilot_reward_rules').select('rules,version').eq('class_id',get('classId')).maybeSingle();
 if(current.error)return {ok:false,message:'規則讀取失敗，請稍後再試。'};
 if((current.data?.version??0)!==Number(get('version')))return {ok:false,message:'規則已更新，請重新整理核對後再儲存。'};
 if(mode==='switch'){
 if(!('flag' in group)||process.env[group.flag]!=='true'||form.get('confirm')!=='yes'||!current.data)return {ok:false,message:'請先儲存規則，並勾選確認這次開關變更。'};
 writing=true;const result=await client.rpc(group.rpc,{target_class:get('classId'),is_enabled:form.get('enabled')==='yes'});if(result.error)return {ok:false,message:'未能確認開關結果，請重新整理核對。',uncertain:true};
 }else{
 const {defaultRewardRules}=await import('../../../../lib/reward-rules');
 const patch=groupRulePatch(group.id,Object.fromEntries(group.fields.map(key=>[key,rewardAdjustment(form.get(key))]))),rules={...(current.data?.rules??defaultRewardRules),...patch};
 if(!patch||!validRewardRules(rules)||form.get('confirm')!=='yes')return {ok:false,message:'請確認整數範圍；護照金幣須由週一到週五不遞增。'};
 writing=true;const result=await client.rpc('save_pilot_reward_rules',{target_class:get('classId'),target_rules:rules,expected_version:Number(get('version'))});if(result.error)return {ok:false,message:'未能確認儲存結果，請重新整理核對；可能有其他分頁已更新。',uncertain:true};
 }
 revalidatePath('/workspace/rewards/rules');revalidatePath('/workspace/settings');return {ok:true,message:mode==='switch'?'開關已儲存':'數值已儲存'};
 }catch{return {ok:false,message:writing?'未收到結果，請重新整理核對後再操作。':'連線失敗，輸入已保留。',uncertain:writing};}
}
