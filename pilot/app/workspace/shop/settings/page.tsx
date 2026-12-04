import {redirect} from 'next/navigation';
import LegacySettings from './legacy';
export const dynamic='force-dynamic';
export default async function Settings({searchParams}:{searchParams:Promise<{student?:string;error?:string;notice?:string}>}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return LegacySettings({searchParams});
 redirect('/workspace/shop');
}
