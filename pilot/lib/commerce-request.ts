/** Only operation fields are stored; never a device token or authentication credential. */
export type CommerceIntent={kind:'purchase';student:string;resource:string;request:string;offer:number;price:number}|{kind:'use';student:string;resource:string;request:string;version:number};
export const commerceUuid=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);
export function validCommerceIntent(value:unknown):value is CommerceIntent{
 if(!value||typeof value!=='object')return false;
 const v=value as CommerceIntent;if(!commerceUuid(v.student)||!commerceUuid(v.resource)||!commerceUuid(v.request))return false;
 const integer=(n:unknown,min:number,max:number)=>Number.isInteger(n)&&Number(n)>=min&&Number(n)<=max;
 return v.kind==='purchase'?integer(v.offer,1,1000000)&&integer(v.price,0,10000):v.kind==='use'&&integer(v.version,1,1000000);
}
export function commerceStorageKey(kind:CommerceIntent['kind'],student:string,resource:string,version?:number){return `pilot-commerce:v1:${kind}:${student}:${resource}${kind==='use'?`:${version}`:''}`;}
export function readCommerceIntent(raw:string|null,kind:CommerceIntent['kind'],student:string,resource:string):CommerceIntent|null{
 if(!raw)return null;const value:unknown=JSON.parse(raw);
 if(!validCommerceIntent(value)||value.kind!==kind||value.student!==student||value.resource!==resource)throw new Error('Invalid saved operation');
 return value;
}
export type CommerceResult={ok:true}|{ok:false;message:string;refresh?:boolean};
export function commerceError(error:{code?:string;message?:string}):CommerceResult{
 const text=error.message??'';
 if(error.code==='23514'&&/offer changed|version changed|not available/i.test(text))return {ok:false,refresh:true,message:'商品或獎品已變更，請重新整理後再操作。'};
 if(error.code==='23514'){
 const message=/insufficient/i.test(text)?'金幣不足。':/sold out/i.test(text)?'商品已售罄。':/level too low/i.test(text)?'尚未達到商品所需等級。':/shop closed/i.test(text)?'商店已關閉。':/learning blocked/i.test(text)?'尚有需要完成的項目，目前不能購買。':/backpack limit/i.test(text)?'背包已達上限，請老師協助。':'未能完成，請老師核對商品或獎品。';
 return {ok:false,message};
 }
 if(error.code==='42501')return {ok:false,message:'無法確認這次操作，請老師檢查白板授權與學生資料。'};
 return {ok:false,message:'結果尚未確認，請按同一按鈕重試；不會另建一筆交易。'};
}

/** A UI deadline is not a transaction cancellation. Retry keeps the same persisted intent. */
export async function awaitCommerceResult(operation:Promise<CommerceResult>,timeoutMs=15000):Promise<CommerceResult>{
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{return await Promise.race([operation,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('Commerce response not confirmed')),timeoutMs);})]);}
 finally{if(timer)clearTimeout(timer);}
}
/** A late response must not erase a newer operation stored under the same product key. */
export function clearCommerceIntent(storage:Pick<Storage,'getItem'|'removeItem'>,key:string,expected:CommerceIntent){
 const current=readCommerceIntent(storage.getItem(key),expected.kind,expected.student,expected.resource);
 if(current?.request===expected.request){storage.removeItem(key);return true;}return false;
}
