'use server';
import {serverClient} from '../../../lib/supabase';import {revalidatePath} from 'next/cache';import {validDate} from '../../../lib/calendar';
export type ContactCollectionInput={room:string;id:string;day:string;title:string;category:string;due:string|null;archived:boolean;version:number};
export async function saveContactCollection(input:ContactCollectionInput):Promise<{ok:boolean;message:string;version?:number;uncertain?:boolean}>{
 if(process.env.PILOT_TEACHER_TOOLS_ENABLED!=='true')return {ok:false,message:'收件功能尚未開放。'};
 const uuid=(v:string)=>/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
 if(!uuid(input.room)||!uuid(input.id)||!validDate(input.day)||input.due&&!validDate(input.due)||!input.title.trim()||input.title.length>80||!['receipt','signature','item','payment'].includes(input.category)||!Number.isInteger(input.version)||input.version<0)return {ok:false,message:'請確認名稱、日期與收件類型。'};
 try{const c=await serverClient(true),a=await c.auth.getUser();if(a.error||a.data.user?.app_metadata.provider!=='google')return {ok:false,message:'請重新登入，輸入保留。'};
 const r=await c.rpc('save_pilot_contact_collection',{room:input.room,record:input.id,day:input.day,title:input.title.trim(),category:input.category,due_day:input.due,archived:input.archived,expected_version:input.version}).abortSignal(AbortSignal.timeout(15000));
 if(r.error)return {ok:false,message:r.error.code==='PT409'?'收件紀錄已更新，請重新整理核對；不會覆蓋已收名單。':'未能儲存，請確認功能已開啟、日期及目前學期；每日最多50項。',uncertain:!['PT409','23514','42501','22007','22008'].includes(r.error.code??'')};
 for(const path of ['/workspace/contact-book','/workspace/collections','/display/contact-book'])revalidatePath(path);return {ok:true,version:Number(r.data),message:'已同步聯絡簿與收件清單'};
 }catch{return {ok:false,message:'結果尚未確認，請用相同內容重試，或重新整理核對。',uncertain:true};}
}
