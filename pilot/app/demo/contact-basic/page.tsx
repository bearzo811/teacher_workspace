import {validDate,taipeiToday} from '../../../lib/calendar';
import {DemoBasicContact} from './view';
export default async function Page({searchParams}:{searchParams:Promise<{day?:string;add?:string;tour?:string}>}){const params=await searchParams;return <DemoBasicContact tour={params.tour==='1'} initialDay={params.day&&validDate(params.day)?params.day:taipeiToday()} add={params.add==='1'}/>;}
