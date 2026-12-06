import {validDate} from './calendar';
export type DemoContactAssignment={id:string;book:string;content:string;removed:boolean};
export function validDemoContactAssignments(value:unknown):value is Record<string,DemoContactAssignment[]>{
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length>500)return false;
 return Object.entries(value).every(([day,rows])=>validDate(day)&&Array.isArray(rows)&&rows.length<=50&&new Set(rows.map(row=>row?.id)).size===rows.length&&rows.every(row=>row&&typeof row.id==='string'&&row.id.length>0&&row.id.length<=80&&typeof row.book==='string'&&row.book.length>0&&row.book.length<=85&&typeof row.content==='string'&&row.content.trim().length>0&&row.content.length<=200&&typeof row.removed==='boolean'));
}
