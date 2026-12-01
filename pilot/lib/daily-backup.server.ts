// Node-only daily backup transaction. No cloud credentials or public endpoint.
import {createHash} from 'node:crypto';
import {validDate} from './calendar';
import type {ClassExport} from './class-export';
import {encryptClassBackup,decryptClassBackup,maxEncryptedBackupBytes} from './encrypted-backup.server';

export interface DailyBackupStore {
 /** Must bypass caches and return the durable object, or null when absent. */
 read(path:string):Promise<string|null>;
 /** Atomic, immutable create: false means another writer already owns this path. */
 create(path:string,value:string):Promise<boolean>;
}
export type RestoreProof={businessDataMatches:boolean;unboundAccessBlocked:boolean;teacherRosterAndReexportPassed:boolean;restoresLoginAccess:boolean};
export type DailyBackupReceipt={format:'teacher-pilot-daily-receipt/1';day:string;scope:string;key_id:string;ciphertext_sha256:string;bytes:number;verified_at:string;restore_verified:true};
type FailureCode='configuration'|'source'|'storage'|'integrity'|'restore';
export type DailyBackupResult={status:'stored'|'recovered'|'already-complete';receipt:DailyBackupReceipt}|{status:'failed';code:FailureCode};
class BackupFailure extends Error {constructor(readonly code:FailureCode){super('Daily backup failed');}}
const hash=(value:string|Uint8Array)=>createHash('sha256').update(value).digest('hex');
const hex=/^[a-f0-9]{64}$/;
const dateOk=(day:string)=>validDate(day)&&day>='2000-01-01'&&day<='2100-12-31';
export function dailyBackupPaths(classId:string,day:string){
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(classId)||!dateOk(day))throw new BackupFailure('configuration');
 const scope=hash(classId.toLowerCase()),base=`daily/v1/${scope}/${day}`;
 return {scope,data:`${base}.backup`,receipt:`${base}.receipt.json`};
}
export function parseDailyReceipt(raw:string):DailyBackupReceipt|null{
 try{
  if(Buffer.byteLength(raw)>4096)return null;
  const r=JSON.parse(raw);
  if(!r||Array.isArray(r)||Object.keys(r).sort().join(',')!=='bytes,ciphertext_sha256,day,format,key_id,restore_verified,scope,verified_at'||r.format!=='teacher-pilot-daily-receipt/1'||typeof r.day!=='string'||!dateOk(r.day)||!hex.test(r.scope)||!hex.test(r.key_id)||!hex.test(r.ciphertext_sha256)||!Number.isSafeInteger(r.bytes)||r.bytes<1||r.bytes>maxEncryptedBackupBytes||r.restore_verified!==true||typeof r.verified_at!=='string'||!Number.isFinite(Date.parse(r.verified_at))||new Date(r.verified_at).toISOString()!==r.verified_at)return null;
  return r;
 }catch{return null;}
}

/** A receipt is committed only after durable read-back and isolated restore.
 * Retries adopt an existing valid ciphertext instead of exporting a later state.
 * All public results are sanitized; keys, plaintext and raw exceptions stay out.
 */
export async function runDailyClassBackup(input:{
 classId:string;day:string;currentKey:Uint8Array;findKey:(id:string)=>Uint8Array|undefined;
 source:()=>Promise<ClassExport>;store:DailyBackupStore;verifyRestore:(value:ClassExport,classId:string)=>Promise<RestoreProof>;now?:()=>string;
}):Promise<DailyBackupResult>{
 try{
  const paths=dailyBackupPaths(input.classId,input.day);
  if(input.currentKey.byteLength!==32)throw new BackupFailure('configuration');
  const read=async(path:string)=>{try{return await input.store.read(path);}catch{throw new BackupFailure('storage');}};
  const create=async(path:string,value:string)=>{try{const created=await input.store.create(path,value);if(typeof created!=='boolean')throw new Error();return created;}catch{throw new BackupFailure('storage');}};
  const initialReceipt=await read(paths.receipt);let ciphertext=await read(paths.data),created=false;
  if(initialReceipt!==null&&ciphertext===null)throw new BackupFailure('integrity');
  if(ciphertext===null){
   let snapshot:ClassExport;
   try{snapshot=await input.source();}catch{throw new BackupFailure('source');}
   try{ciphertext=encryptClassBackup({...snapshot,_daily_backup:{day:input.day,scope:paths.scope}} as ClassExport,input.classId,input.currentKey);}catch{throw new BackupFailure('integrity');}
   created=await create(paths.data,ciphertext);
   ciphertext=await read(paths.data);
   if(ciphertext===null)throw new BackupFailure('storage');
  }
  if(Buffer.byteLength(ciphertext)>maxEncryptedBackupBytes)throw new BackupFailure('integrity');
  let keyId:string;
  try{keyId=JSON.parse(ciphertext).key_id;if(!hex.test(keyId))throw new Error();}catch{throw new BackupFailure('integrity');}
  let key:Uint8Array|undefined;
  try{key=input.findKey(keyId);}catch{throw new BackupFailure('configuration');}
  if(!key||key.byteLength!==32||hash(key)!==keyId)throw new BackupFailure('configuration');
  let snapshot:ClassExport;
  try{
   snapshot=decryptClassBackup(ciphertext,input.classId,key);
   const bound=(snapshot as ClassExport&{_daily_backup?:{day:string;scope:string}})._daily_backup;
   if(bound?.day!==input.day||bound?.scope!==paths.scope)throw new Error();
  }catch{throw new BackupFailure('integrity');}
  const matches=(receipt:DailyBackupReceipt|null)=>!!receipt&&receipt.day===input.day&&receipt.scope===paths.scope&&receipt.key_id===keyId&&receipt.ciphertext_sha256===hash(ciphertext!)&&receipt.bytes===Buffer.byteLength(ciphertext!);
  if(initialReceipt!==null&&!matches(parseDailyReceipt(initialReceipt)))throw new BackupFailure('integrity');
  try{
   const proof=await input.verifyRestore(snapshot,input.classId);
   if(proof.businessDataMatches!==true||proof.unboundAccessBlocked!==true||proof.teacherRosterAndReexportPassed!==true||proof.restoresLoginAccess!==false)throw new Error();
  }catch{throw new BackupFailure('restore');}
  if(initialReceipt!==null)return {status:'already-complete',receipt:parseDailyReceipt(initialReceipt)!};
  const verified_at=(input.now??(()=>new Date().toISOString()))();
  const receipt:DailyBackupReceipt={format:'teacher-pilot-daily-receipt/1',day:input.day,scope:paths.scope,key_id:keyId,ciphertext_sha256:hash(ciphertext),bytes:Buffer.byteLength(ciphertext),verified_at,restore_verified:true};
  if(!parseDailyReceipt(JSON.stringify(receipt)))throw new BackupFailure('configuration');
  await create(paths.receipt,JSON.stringify(receipt));
  const saved=await read(paths.receipt),committed=saved===null?null:parseDailyReceipt(saved);
  if(!matches(committed))throw new BackupFailure('integrity');
  return {status:created?'stored':'recovered',receipt:committed!};
 }catch(error){return {status:'failed',code:error instanceof BackupFailure?error.code:'configuration'};}
}

/** Read-only 30-day retention plan. This function never deletes any object.
 * Keep today and the preceding 29 dates; ignore malformed/unverified receipts.
 */
export function planDailyBackupRetention(today:string,records:{path:string;receipt:string;payloadVerified:boolean}[]){
 if(!dateOk(today))throw new BackupFailure('configuration');
 const cutoffDay=new Date(Date.parse(`${today}T00:00:00Z`)-29*86400000).toISOString().slice(0,10);
 const candidates=new Set<string>();let ignored=0;
 for(const item of records){
  const receipt=parseDailyReceipt(item.receipt);
  if(!receipt||!item.payloadVerified||item.path!==`daily/v1/${receipt.scope}/${receipt.day}.receipt.json`||receipt.day>today){ignored++;continue;}
  if(receipt.day<cutoffDay){candidates.add(item.path);candidates.add(`daily/v1/${receipt.scope}/${receipt.day}.backup`);}
 }
 return {cutoffDay,candidates:[...candidates].sort(),ignored};
}
