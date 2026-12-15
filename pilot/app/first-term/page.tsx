import {redirect} from 'next/navigation';
import {workspaceContext} from '../../lib/workspace-context';
import {WorkspaceSetupFrame} from '../workspace/setup-frame';
import {FirstTerm} from './term';
export default async function Page(){
 const {client,classroom,classError}=await workspaceContext();
 if(classError)return <p role="alert">無法讀取班級，請重新整理。</p>;
 if(!classroom)redirect('/workspace/settings');
 const terms=await client.from('pilot_terms').select('active').eq('class_id',classroom.id);
 if(terms.error)return <p role="alert">無法讀取學期，請重新整理。</p>;
 if(terms.data.length&&!terms.data.some(t=>t.active))redirect('/workspace/calendar');
 if(terms.data.length)redirect('/workspace/today?welcome=1');
 return <WorkspaceSetupFrame><FirstTerm classId={classroom.id}/></WorkspaceSetupFrame>;
}
