import {HomeworkPreview} from './view';
export const metadata={title:'作業繳交・介面預覽 | Teacher Workspace',robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{arranged?:string}>}){const params=await searchParams;return <HomeworkPreview arranged={params.arranged==='1'}/>;}
