/** Only public source identity, display name and enabled state; no reward rules or private notes. */
export type RegisteredTask={source:'routine'|'return'|'passport'|'reading';key:string;name:string;archived:boolean;once_day:string|null};
export function registeredOptions(items:{id:string;name:string}[],catalog:RegisteredTask[]|undefined,source:RegisteredTask['source'],day?:string){return items.flatMap(item=>{const match=catalog?.find(t=>t.source===source&&t.key===(source==='return'?`${day}:${item.id}`:item.id));return match?.archived?[]:[{...item,name:match?.name??item.name}];});}
