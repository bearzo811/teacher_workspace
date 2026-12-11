import {validDate} from '../../../../lib/calendar';
import {redirect} from 'next/navigation';
import {workspaceContext} from '../../../../lib/workspace-context';
import {moduleSetup} from '../../../../lib/module-setup';
import {moduleEnabled} from '../../../../lib/modules';
import {FeatureActivation} from '../activation';
import {featureCatalog,availableFeatures} from '../../../../lib/module-catalog';
import {FeatureSetupReview} from './review';
import type {SetupTerm} from '../../../../lib/feature-setup';
export const dynamic='force-dynamic';
export default async function Setup({searchParams}:{searchParams:Promise<{feature?:string;task?:string;day?:string}>}){
 if(process.env.PILOT_PROGRESSIVE_MODULES_ENABLED!=='true')redirect('/workspace/settings');
 const params=await searchParams;if(['passport','reading','checklists','routines'].includes(params.feature??''))redirect('/workspace/features/setup?feature='+(params.feature==='routines'?'life_tasks':'periodic_checks'));const feature=featureCatalog.find(row=>row.id===params.feature);if(!feature)redirect('/workspace/features');
 const {client,classroom,classError}=await workspaceContext();if(!classroom&&!classError)redirect('/workspace/settings');
 if(classError)return <p role="alert">班級資料無法載入，請重新整理。</p>;
 if(!availableFeatures(process.env).includes(feature.id))return <p>這項功能尚未開放。</p>;
 if(!moduleEnabled(classroom!.enabled_modules,feature.id))return <FeatureActivation feature={feature.id} classId={classroom!.id} selected={classroom!.enabled_modules}/>;
 const [setup,term,terms]=await Promise.all([moduleSetup(),client.from('pilot_terms').select('id,name,start_date,end_date,active').eq('class_id',classroom!.id).eq('active',true).maybeSingle(),client.from('pilot_terms').select('id',{count:'exact',head:true}).eq('class_id',classroom!.id)]);
 if(setup.error||term.error||terms.error)return <p role="alert">設定資料無法完整載入，請重新整理。</p>;
 return <FeatureSetupReview contactAssignmentDay={feature.id==='contact'&&params.task==='assignment'&&params.day&&validDate(params.day)?params.day:undefined} feature={feature.id} facts={setup.facts} term={(term.data??null) as SetupTerm|null} hasPriorTerms={(terms.count??0)>0} levelsEnabled={moduleEnabled(classroom!.enabled_modules,'levels')}/>;
}
