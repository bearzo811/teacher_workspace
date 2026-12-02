import LegacyReading from './legacy';
import {ReadingScreen} from './screen';
export const dynamic='force-dynamic';
export default async function Reading({searchParams}:{searchParams:Promise<{notice?:string;error?:string}>}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return LegacyReading({searchParams});
 return ReadingScreen({kind:'reflection'});
}
