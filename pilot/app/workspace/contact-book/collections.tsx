import Link from 'next/link';import {serverClient} from '../../../lib/supabase';import {ContactCollectionList,type ContactCollection} from './collection-view';
export async function ContactCollections({room,day,due,enabled}:{room:string;day:string;due:string|null;enabled:boolean}){
 if(process.env.PILOT_TEACHER_TOOLS_ENABLED!=='true')return null;
 if(!enabled)return <details style={{marginTop:12}}><summary>＋ 新增收件</summary><Link href="/workspace/features/setup?feature=collections">開啟收件清單後，在這裡登記回條、簽名或物品。</Link></details>;
 const c=await serverClient(),r=await c.from('pilot_contact_collection_links').select('tool_id,tool:pilot_teacher_tools!inner(id,title,payload,archived,version)',{count:'exact'}).eq('class_id',room).eq('contact_day',day).limit(51);
 if(r.error||(r.count??0)>50)return <p role="alert">收件事項未完整載入，請重新整理後再編輯。</p>;
 const items=(r.data??[]).map(row=>{const tool=(Array.isArray(row.tool)?row.tool[0]:row.tool) as {id:string;title:string;payload:{category:string;due_day:string|null};archived:boolean;version:number};return {id:tool.id,title:tool.title,category:tool.payload.category,due:tool.payload.due_day,archived:tool.archived,version:tool.version};}) as ContactCollection[];
 return <ContactCollectionList key={room+':'+day} room={room} day={day} due={due} items={items}/>;
}
