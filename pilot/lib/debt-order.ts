export type DebtPreference={student_id:string;term_id:string;ordered_keys:string[];show_more:boolean;version:number};
export function moveDebtItem<T extends {id:string}>(items:readonly T[],id:string,destination:number):T[]{
 const item=items.find(row=>row.id===id);if(!item||!Number.isInteger(destination))return [...items];
 const next=items.filter(row=>row.id!==id);next.splice(Math.max(0,Math.min(next.length,destination)),0,item);return next;
}
// Missing/completed/archived keys never create phantom debt. New items keep default order.
export function orderDebt<T extends {id:string}>(items:readonly T[],keys:readonly string[]=[]):T[]{
 const ranks=new Map<string,number>();keys.forEach((key,index)=>{if(!ranks.has(key))ranks.set(key,index);});
 return items.map((item,index)=>({item,index})).sort((a,b)=>(ranks.get(a.item.id)??Infinity)-(ranks.get(b.item.id)??Infinity)||a.index-b.index).map(row=>row.item);
}
