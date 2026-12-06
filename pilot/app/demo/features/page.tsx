import {DemoFeatures} from './view';
export default async function Demo({searchParams}:{searchParams:Promise<{feature?:string}>}){const params=await searchParams;return <><p style={{padding:12}}>虛構預覽，不儲存真實設定。</p><DemoFeatures focus={params.feature}/></>;}
