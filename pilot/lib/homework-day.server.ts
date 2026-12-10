import {serverClient} from './supabase';
import type {HomeworkException} from './homework-exceptions';
export type DayAssignment={id:string;workbook_id:string;content:string;contact_day:string;due_day:string;exceptions:HomeworkException[]};
export async function homeworkDay(client:Awaited<ReturnType<typeof serverClient>>,room:string,day:string){
 const result=await client.rpc('get_pilot_homework_day',{target_class:room,target_day:day});
 const data=result.error?[]:(result.data??[]) as DayAssignment[];
 return {data,error:result.error,count:data.length};
}
