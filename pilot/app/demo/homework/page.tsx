import {validDate} from '../../../lib/calendar';
import {HomeworkPreview} from './view';
export const metadata={title:'作業繳交・介面預覽 | FTT — For Taiwan Teacher',robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{arranged?:string;day?:string}>}){const params=await searchParams;return <HomeworkPreview arranged={params.arranged==='1'} initialDay={params.day&&validDate(params.day)?params.day:undefined}/>;}
