import {redirect} from 'next/navigation';
import {featureCatalog} from '../../../../lib/module-catalog';
import {DemoFeatureSetup} from './view';
export default async function Demo({searchParams}:{searchParams:Promise<{feature?:string;fail?:string}>}){const params=await searchParams,feature=featureCatalog.find(row=>row.id===params.feature);if(!feature)redirect('/demo/features');return <DemoFeatureSetup feature={feature.id} simulateFailure={params.fail==='1'}/>;}
