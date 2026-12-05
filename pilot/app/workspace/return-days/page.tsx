import {redirect} from 'next/navigation';
import {validDate,taipeiToday} from '../../../lib/calendar';
import LegacyReturnDays from './legacy';
export const dynamic='force-dynamic';
export default async function ReturnDays({searchParams}:{searchParams:Promise<{day?:string;notice?:string;error?:string}>}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return LegacyReturnDays({searchParams});
 const params=await searchParams,day=params.day&&validDate(params.day)?params.day:taipeiToday();
 redirect(`/workspace/routines?day=${day}`);
}
