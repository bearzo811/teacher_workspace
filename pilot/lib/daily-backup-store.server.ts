import {get,put} from '@vercel/blob';
import type {DailyBackupStore} from './daily-backup.server';
import {maxEncryptedBackupBytes} from './encrypted-backup.server';

const allowed=/^daily\/v1\/[a-f0-9]{64}\/\d{4}-\d{2}-\d{2}\.(backup|receipt\.json)$/;
/** Private only. No URL returned to a browser or explicit delete operation.
 * Provider TTL removes each newly written object after at least 30 full days.
 */
export function privateDailyBackupStore(token:string,sdk:Pick<{get:typeof get;put:typeof put},'get'|'put'>={get,put}):DailyBackupStore{
 if(!token)throw new Error('Backup storage unavailable');
 const read=async(path:string)=>{
  if(!allowed.test(path))throw new Error('Invalid backup path');
  const response=await sdk.get(path,{access:'private',token,useCache:false,abortSignal:AbortSignal.timeout(30000)});
  if(response===null)return null;
  const limit=path.endsWith('.receipt.json')?4096:maxEncryptedBackupBytes;
  if(response.statusCode!==200||response.blob.pathname!==path||response.blob.size>limit)throw new Error('Invalid backup object');
  const reader=response.stream.getReader(),chunks:Uint8Array[]=[];let size=0;
  try{
   for(;;){const next=await reader.read();if(next.done)break;size+=next.value.byteLength;if(size>limit)throw new Error('Backup object too large');chunks.push(next.value);}
   return new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));
  }finally{await reader.cancel();reader.releaseLock();}
 };
 return {read,create:async(path,value)=>{
  if(!allowed.test(path)||Buffer.byteLength(value)>(path.endsWith('.receipt.json')?4096:maxEncryptedBackupBytes))throw new Error('Invalid backup object');
  try{
   await sdk.put(path,value,{access:'private',token,addRandomSuffix:false,allowOverwrite:false,ttlDays:30,contentType:'application/json',abortSignal:AbortSignal.timeout(30000)});
   return true;
  }catch{
   // An existing object or an ambiguous response may have won the race. The
   // transaction will independently decrypt and verify the durable value.
   if(await read(path)!==null)return false;
   throw new Error('Backup storage unavailable');
  }
 }};
}
