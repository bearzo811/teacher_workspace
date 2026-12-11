import Tools from '../tools/page';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<{record?:string}>}){const p=await searchParams;return Tools({searchParams:Promise.resolve({...p,kind:'notes'})});}
