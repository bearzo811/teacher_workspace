import {redirect} from 'next/navigation';
import LegacyMakeups from './legacy';
export const dynamic='force-dynamic';
export default async function Makeups({searchParams}:{searchParams:Promise<{error?:string;notice?:string;month?:string}>}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return LegacyMakeups({searchParams});
 redirect('/workspace/duty/covers');
}
