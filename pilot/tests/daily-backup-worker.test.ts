import test from 'node:test';
import assert from 'node:assert/strict';
import {exportFixture} from '../app/display/preview/export-fixture';
import {authorizedBackupCron,parseBackupKeyring,runDailyBackupWorker,type BackupRpc} from '../lib/daily-backup-worker.server';

test('backup cron rejects missing, short or incorrect secrets and keyring is bounded and erasable',()=>{
 const secret='a'.repeat(64);
 assert.equal(authorizedBackupCron(`Bearer ${secret}`,secret),true);
 for(const header of [null,secret,`Bearer ${'b'.repeat(64)}`,`Bearer ${secret} `])assert.equal(authorizedBackupCron(header,secret),false);
 assert.equal(authorizedBackupCron('Bearer short','short'),false);
 for(const raw of [undefined,'{}','[]','["secret"]',JSON.stringify(Array(9).fill(Buffer.alloc(32).toString('base64'))),JSON.stringify(Array(2).fill(Buffer.alloc(32).toString('base64')))])assert.throws(()=>parseBackupKeyring(raw),/configuration/);
 const ring=parseBackupKeyring(JSON.stringify([Buffer.alloc(32,7).toString('base64')])),key=ring.currentKey;
 assert.equal(key[0],7);ring.dispose();assert.ok(key.every(v=>v===0));
});
function fixture(){
 const f=exportFixture(1),keyring=parseBackupKeyring(JSON.stringify([Buffer.alloc(32,7).toString('base64')])),objects=new Map<string,string>();
 const claim={class_id:f.classId,day:'2026-12-01',lease_id:'12345678-0000-4000-8000-123456789abc',export:f.envelope};
 const calls:{name:string;args?:Record<string,unknown>}[]=[];let claimed=false,finished=false;
 const rpc:BackupRpc=async(name,args)=>{
  calls.push({name,args});
  if(name==='claim_pilot_daily_backup'){if(claimed)return {data:null,error:null};claimed=true;return {data:claim,error:null};}
  if(name==='finish_pilot_daily_backup'){finished=args?.succeeded===true;return {data:true,error:null};}
  return {data:{total:1,success:finished?1:0,failed:finished?0:1,running:0,pending:0},error:null};
 };
 return {keyring,rpc,calls,claim,objects,store:{read:async(p:string)=>objects.get(p)??null,create:async(p:string,v:string)=>{if(objects.has(p))return false;objects.set(p,v);return true;}},verifyRestore:async()=>({businessDataMatches:true,unboundAccessBlocked:true,teacherRosterAndReexportPassed:true,restoresLoginAccess:false})};
}
test('worker records only verified results and returns aggregate counts without student data',async()=>{
 const f=fixture();try{
  const result=await runDailyBackupWorker(f);assert.equal(result.complete,true);assert.equal(result.handled,1);
  const finish=f.calls.find(c=>c.name==='finish_pilot_daily_backup')!.args!;
  assert.equal(finish.succeeded,true);assert.match(String(finish.cipher_digest),/^[a-f0-9]{64}$/);assert.ok(Number(finish.cipher_bytes)>0);
  assert.ok(!JSON.stringify(result).includes(f.claim.class_id));assert.equal(f.objects.size,2);
 }finally{f.keyring.dispose();}
});
test('worker exposes partial failures and bounds claims instead of silently completing',async()=>{
 const f=fixture();try{
  const result=await runDailyBackupWorker({...f,verifyRestore:async()=>{throw new Error('private student name');}});
  assert.equal(result.complete,false);assert.equal(result.attemptFailures,1);
  assert.equal(f.calls.find(c=>c.name==='finish_pilot_daily_backup')?.args?.failure_code,'restore');
  assert.ok(!JSON.stringify(result).includes('private'));
  let count=0;
  const partial=await runDailyBackupWorker({...f,maxJobs:2,rpc:async(name)=>{
   if(name==='claim_pilot_daily_backup'){count++;return {data:{...f.claim,error_code:'capacity'},error:null};}
   return {data:{total:3,success:0,failed:1,running:0,pending:2},error:null};
  }});
  assert.equal(count,2);assert.equal(partial.complete,false);assert.equal(partial.handled,2);
  const unavailable=await runDailyBackupWorker({...f,rpc:async()=>({data:null,error:{message:'private SQL'}})});
  assert.deepEqual(unavailable,{complete:false,handled:0,attemptFailures:0,error:'worker'});
 }finally{f.keyring.dispose();}
});
