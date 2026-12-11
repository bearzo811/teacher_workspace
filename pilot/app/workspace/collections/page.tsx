import Tools from '../tools/page';
export const dynamic='force-dynamic';
export default function Page(){return Tools({searchParams:Promise.resolve({kind:'collections'})});}
