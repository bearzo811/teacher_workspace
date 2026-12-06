import {redirect} from 'next/navigation';
import {workspaceContext} from '../../../../lib/workspace-context';
import {moduleSetup} from '../../../../lib/module-setup';
import {moduleEnabled} from '../../../../lib/modules';
import {featureCatalog} from '../../../../lib/module-catalog';
import {FeatureSetupReview} from './review';
import type {SetupTerm} from '../../../../lib/feature-setup';
export const dynamic='force-dynamic';
export default async function Setup({searchParams}:{searchParams:Promise<{feature?:string}>}){
 if(process.env.PILOT_PROGRESSIVE_MODULES_ENABLED!=='true')redirect('/workspace/settings');
 const params=await searchParams,feature=featureCatalog.find(row=>row.id===params.feature);if(!feature)redirect('/workspace/features');
 const {client,classroom,classError}=await workspaceContext();if(!classroom&&!classError)redirect('/workspace/settings');
 if(classError)return <p role="alert">班級資料無法載入，請重新整理。</p>;
 if(!moduleEnabled(classroom!.enabled_modules,feature.id))redirect(`/workspace/features?feature=${feature.id}`);
 const setup=await moduleSetup(),terms=await client.from('pilot_terms').select('id,name,start_date,end_date,active').eq('class_id',classroom!.id).order('start_date',{ascending:false}).limit(30);
 if(setup.error||terms.error)return <p role="alert">設定資料無法完整載入，請重新整理。</p>;
 return <FeatureSetupReview feature={feature.id} facts={setup.facts} term={(terms.data?.find(term=>term.active)??null) as SetupTerm|null} hasPriorTerms={!!terms.data?.length} levelsEnabled={moduleEnabled(classroom!.enabled_modules,'levels')}/>;
}
