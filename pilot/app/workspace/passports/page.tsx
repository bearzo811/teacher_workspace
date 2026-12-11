import {redirect} from 'next/navigation';
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){const p=await searchParams;const query=new URLSearchParams(Object.entries(p).filter((e):e is [string,string]=>typeof e[1]==='string'));redirect('/workspace/periodic-checks'+(query.size?'?'+query.toString():''));}
