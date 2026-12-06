import {ReadingKindSettings} from '../reading/kind-settings';
import {activeReadingKinds} from '../../../lib/reading-kinds';
import {redirect} from 'next/navigation';
import {workspaceContext} from '../../../lib/workspace-context';
import {moduleSetup} from '../../../lib/module-setup';
import {featureCatalog,availableFeatures} from '../../../lib/module-catalog';
import {FeaturesReview} from './review';
export const dynamic='force-dynamic';
export default async function Features({searchParams}:{searchParams:Promise<{feature?:string}>}){
 if(process.env.PILOT_PROGRESSIVE_MODULES_ENABLED!=='true')redirect('/workspace/settings');
 const {client,classroom,classError}=await workspaceContext(),params=await searchParams;if(!classroom&&!classError)redirect('/workspace/settings');const setup=await moduleSetup();
 if(classError||setup.error)return <main><h1>加入功能</h1><p role="alert">設定無法完整載入，請重新整理。</p></main>;
 const kinds=classroom?.enabled_modules.includes('reading')?await client.from('pilot_classes').select('reading_kinds,reading_kinds_version').eq('id',classroom.id).single():null;
 const focus=params.feature&&featureCatalog.some(row=>row.id===params.feature)?params.feature:undefined;
 return <FeaturesReview key={classroom!.enabled_modules.join(',')} classId={classroom!.id} selected={classroom!.enabled_modules} facts={setup.facts} focus={focus} available={availableFeatures(process.env)} readingSettings={kinds?.data?<ReadingKindSettings classId={classroom!.id} selected={activeReadingKinds(kinds.data.reading_kinds)} version={kinds.data.reading_kinds_version}/>:undefined}/>;
}
