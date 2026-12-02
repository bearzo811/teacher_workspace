import {redirect} from 'next/navigation';
import LegacyWorkspace from './legacy';
import {workspaceContext} from '../../lib/workspace-context';
export const dynamic='force-dynamic';
export default async function Workspace({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return LegacyWorkspace({searchParams});
 const params=await searchParams,{client,classroom,classError}=await workspaceContext();
 const registration=await client.rpc('register_pilot_teacher');
 if(registration.error||registration.data!==true)redirect('/workspace/settings');
 if(process.env.PILOT_DATA_LIFECYCLE_ENABLED==='true'){
  const result=await client.rpc('get_pilot_erasure_state');
  if(result.error)return <main style={{padding:32}}><h1>班級狀態暫時無法確認</h1><p role="alert">請重新整理後再試，暫不提供編輯。</p></main>;
  if(result.data?.account_pending)redirect('/workspace/privacy');
 }
 if(classError)return <main style={{padding:32}}><h1>班級資料暫時無法載入</h1><p role="alert">請稍後重新整理，避免重複建立。</p></main>;
 if(!classroom||params.error||params.notice){const query=new URLSearchParams();if(params.error)query.set('error',params.error);if(params.notice)query.set('notice',params.notice);redirect('/workspace/settings'+(query.size?'?'+query:''));}
 redirect('/workspace/today');
}
