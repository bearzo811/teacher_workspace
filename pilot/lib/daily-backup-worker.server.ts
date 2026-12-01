import {createHash,timingSafeEqual} from 'node:crypto';
import {runDailyClassBackup,type DailyBackupStore,type RestoreProof} from './daily-backup.server';
import {validClassExport,type ClassExport} from './class-export';

export function authorizedBackupCron(header:string|null,secret:string|undefined){
 if(!secret||secret.length<32||!header)return false;
 const actual=Buffer.from(header),expected=Buffer.from(`Bearer ${secret}`);
 return actual.length===expected.length&&timingSafeEqual(actual,expected);
}
export function parseBackupKeyring(raw:string|undefined){
 const keys:Buffer[]=[];
 try{
  if(!raw||raw.length>4096)throw new Error();
  const values:unknown=JSON.parse(raw);
  if(!Array.isArray(values)||values.length<1||values.length>8)throw new Error();
  for(const value of values){
   if(typeof value!=='string'||!/^[A-Za-z0-9+/]{43}=$/.test(value))throw new Error();
   const key=Buffer.from(value,'base64');keys.push(key);
   if(key.byteLength!==32||key.toString('base64')!==value)throw new Error();
  }
  const ring=new Map(keys.map(key=>[createHash('sha256').update(key).digest('hex'),key]));
  if(ring.size!==keys.length)throw new Error();
  return {currentKey:keys[0],findKey:(id:string)=>ring.get(id),dispose:()=>keys.forEach(k=>k.fill(0))};
 }catch{keys.forEach(k=>k.fill(0));throw new Error('Backup key configuration unavailable');}
}
type RpcResult={data:unknown;error:unknown};
export type BackupRpc=(name:string,args?:Record<string,unknown>)=>PromiseLike<RpcResult>;
type Claim={class_id:string;day:string;lease_id:string;export?:ClassExport;error_code?:string};
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
/** Bounded sequential worker. Partial runs are explicitly incomplete, never green. */
export async function runDailyBackupWorker(input:{rpc:BackupRpc;store:DailyBackupStore;keyring:ReturnType<typeof parseBackupKeyring>;verifyRestore:(value:ClassExport,classId:string)=>Promise<RestoreProof>;now?:()=>number;maxJobs?:number;budgetMs?:number}){
 const now=input.now??Date.now,start=now();let handled=0,failed=0;
 const maxJobs=Math.min(30,Math.max(1,input.maxJobs??10)),budget=Math.min(200000,Math.max(1,input.budgetMs??180000));
 try{
  while(handled<maxJobs&&now()-start<budget){
   const claimResult=await input.rpc('claim_pilot_daily_backup');
   if(claimResult.error)throw new Error();
   if(claimResult.data===null)break;
   const claim=claimResult.data as Claim;
   if(!claim||!uuid.test(claim.class_id)||!uuid.test(claim.lease_id)||!/^\d{4}-\d{2}-\d{2}$/.test(claim.day))throw new Error();
   handled++;
   // Source failures have already been recorded by the claim transaction.
   if(claim.error_code){failed++;continue;}
   if(!validClassExport(claim.export,claim.class_id))throw new Error();
   const result=await runDailyClassBackup({classId:claim.class_id,day:claim.day,...input.keyring,source:async()=>claim.export!,store:input.store,verifyRestore:input.verifyRestore});
   const saved=await input.rpc('finish_pilot_daily_backup',{target_class:claim.class_id,target_day:claim.day,expected_lease:claim.lease_id,succeeded:result.status!=='failed',cipher_digest:result.status==='failed'?null:result.receipt.ciphertext_sha256,cipher_bytes:result.status==='failed'?null:result.receipt.bytes,failure_code:result.status==='failed'?result.code:null});
   if(result.status==='failed')failed++;
   if(saved.error||saved.data!==true)throw new Error();
  }
  const summary=await input.rpc('get_pilot_daily_backup_run');
  if(summary.error||!summary.data||typeof summary.data!=='object')throw new Error();
  const s=summary.data as Record<string,unknown>;
  for(const key of ['total','success','failed','running','pending'])if(!Number.isSafeInteger(s[key])||Number(s[key])<0)throw new Error();
  if(Number(s.success)+Number(s.failed)+Number(s.running)+Number(s.pending)!==s.total)throw new Error();
  return {complete:s.total===s.success,handled,attemptFailures:failed,total:Number(s.total),success:Number(s.success),failed:Number(s.failed),running:Number(s.running),pending:Number(s.pending)};
 }catch{return {complete:false,handled,attemptFailures:failed,error:'worker' as const};}
}
