import {redirect} from 'next/navigation';
import {workspaceContext} from '../../lib/workspace-context';
import {WorkspaceSetupFrame} from '../workspace/setup-frame';
import {FirstTerm} from './term';
export default async function Page({searchParams}:{searchParams:Promise<{review?:string;step?:string}>}){
 const {client,classroom,classError}=await workspaceContext();
 if(classError)return <p role="alert">無法讀取班級，請重新整理。</p>;
 if(!classroom)redirect('/workspace/settings');
 const terms=await client.from('pilot_terms').select('id,name,start_date,end_date,active').eq('class_id',classroom.id);
 if(terms.error)return <p role="alert">無法讀取學期，請重新整理。</p>;
 if(terms.data.length&&!terms.data.some(t=>t.active))redirect('/workspace/calendar');
 const term=terms.data.find(t=>t.active);
 if(term&&(await searchParams).review!=='1')redirect('/workspace/today?welcome=1');
 if(term&&(terms.data.length!==1||!/^\d+ 學年度 [上下]學期$/.test(term.name)))redirect('/workspace/calendar');
 const roster=await client.from('pilot_students').select('id,seat,name,deleted_at').eq('class_id',classroom.id).order('seat');
 if(roster.error)return <p role="alert">名冊讀取失敗，請重新整理。</p>;

 return <WorkspaceSetupFrame><FirstTerm initialReview={(await searchParams).step==='class'} room={{id:classroom.id,name:classroom.name,students:roster.data,editable:process.env.PILOT_ROSTER_MANAGEMENT_ENABLED==='true'}} existing={term}/></WorkspaceSetupFrame>;
}
