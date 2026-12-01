import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {exportFixture} from '../app/display/preview/export-fixture';
import {createBackupKey} from '../lib/encrypted-backup.server';
import {runDailyClassBackup,dailyBackupPaths,parseDailyReceipt,planDailyBackupRetention,type DailyBackupStore} from '../lib/daily-backup.server';
const digest=(key:Uint8Array)=>createHash('sha256').update(key).digest('hex');
function fixture(){
 const source=exportFixture(1),key=createBackupKey(),objects=new Map<string,string>();let exports=0,verifications=0;
 const store:DailyBackupStore={read:async p=>objects.get(p)??null,create:async(p,v)=>{if(objects.has(p))return false;objects.set(p,v);return true;}};
 // Unit tests exercise storage/state transitions. The populated-class integration
 // test uses the real PGlite verifier, never this controlled proof substitute.
 const args={classId:source.classId,day:'2026-12-01',currentKey:key,findKey:(id:string)=>id===digest(key)?key:undefined,source:async()=>{exports++;return source.envelope;},store,verifyRestore:async()=>{verifications++;return {businessDataMatches:true,unboundAccessBlocked:true,teacherRosterAndReexportPassed:true,restoresLoginAccess:false};},now:()=> '2026-12-01T01:00:00.000Z'};
 return {source,key,objects,store,args,counts:()=>({exports,verifications})};
}
test('daily backup commits only verified ciphertext and retries without overwriting or exporting later state',async()=>{
 const f=fixture(),first=await runDailyClassBackup(f.args);assert.equal(first.status,'stored');assert.equal(f.objects.size,2);
 const before=[...f.objects];assert.ok(!JSON.stringify(before).includes(f.source.classId));assert.ok(!JSON.stringify(before).includes('虛構'));
 assert.equal((await runDailyClassBackup({...f.args,source:async()=>{throw new Error('must not export again');}})).status,'already-complete');
 assert.deepEqual([...f.objects],before);assert.deepEqual(f.counts(),{exports:1,verifications:2});
});
test('partial backup retries adopt the first stored snapshot, and ambiguous receipt failures remain recoverable',async()=>{
 const f=fixture(),paths=dailyBackupPaths(f.args.classId,f.args.day);
 const failReceipt:DailyBackupStore={...f.store,create:async(p,v)=>{if(p===paths.receipt)throw new Error('private storage error');return f.store.create(p,v);}};
 assert.deepEqual(await runDailyClassBackup({...f.args,store:failReceipt}),{status:'failed',code:'storage'});assert.equal(f.objects.size,1);
 const original=f.objects.get(paths.data);assert.equal((await runDailyClassBackup({...f.args,source:async()=>{throw new Error('must adopt');}})).status,'recovered');assert.equal(f.objects.get(paths.data),original);
 const g=fixture(),ambiguous:DailyBackupStore={...g.store,create:async(p,v)=>{const result=await g.store.create(p,v);if(p.endsWith('.receipt.json'))throw new Error('lost response after durable commit');return result;}};
 assert.deepEqual(await runDailyClassBackup({...g.args,store:ambiguous}),{status:'failed',code:'storage'});
 assert.equal((await runDailyClassBackup(g.args)).status,'already-complete');
});
test('simultaneous writers share one immutable snapshot and one receipt',async()=>{
 const f=fixture(),results=await Promise.all([runDailyClassBackup(f.args),runDailyClassBackup({...f.args,now:()=> '2026-12-01T01:01:00.000Z'})]);
 assert.ok(results.every(r=>r.status!=='failed'));assert.equal(results.filter(r=>r.status==='stored').length,1);assert.equal(f.objects.size,2);
});
test('restore failure never leaves a success receipt, and raw source or verifier errors are not exposed',async()=>{
 const f=fixture();assert.deepEqual(await runDailyClassBackup({...f.args,source:async()=>{throw new Error('student name and secret');}}),{status:'failed',code:'source'});assert.equal(f.objects.size,0);
 assert.deepEqual(await runDailyClassBackup({...f.args,verifyRestore:async()=>{throw new Error('private SQL');}}),{status:'failed',code:'restore'});assert.equal(f.objects.size,1);
 assert.deepEqual(await runDailyClassBackup({...f.args,verifyRestore:async()=>({businessDataMatches:true,unboundAccessBlocked:true,teacherRosterAndReexportPassed:true,restoresLoginAccess:true})}),{status:'failed',code:'restore'});
 assert.equal((await runDailyClassBackup(f.args)).status,'recovered');
});
test('wrong class, wrong day, lost payload and corrupted receipts cannot masquerade as a successful backup',async()=>{
 const f=fixture();await runDailyClassBackup(f.args);const paths=dailyBackupPaths(f.args.classId,f.args.day),ciphertext=f.objects.get(paths.data)!;
 const otherClass='00000000-0000-4000-8000-000000000099',other=dailyBackupPaths(otherClass,f.args.day);f.objects.set(other.data,ciphertext);
 assert.deepEqual(await runDailyClassBackup({...f.args,classId:otherClass}),{status:'failed',code:'integrity'});
 const tomorrow=dailyBackupPaths(f.args.classId,'2026-12-02');f.objects.set(tomorrow.data,ciphertext);
 assert.deepEqual(await runDailyClassBackup({...f.args,day:'2026-12-02'}),{status:'failed',code:'integrity'});
 const receipt=JSON.parse(f.objects.get(paths.receipt)!);f.objects.set(paths.receipt,JSON.stringify({...receipt,ciphertext_sha256:'0'.repeat(64)}));
 assert.deepEqual(await runDailyClassBackup(f.args),{status:'failed',code:'integrity'});
 f.objects.delete(paths.data);assert.deepEqual(await runDailyClassBackup(f.args),{status:'failed',code:'integrity'});
});
test('key rotation does not overwrite old daily backups and unknown keys fail closed',async()=>{
 const f=fixture();await runDailyClassBackup(f.args);const before=[...f.objects],next=createBackupKey();
 assert.deepEqual(await runDailyClassBackup({...f.args,currentKey:next,findKey:()=>undefined}),{status:'failed',code:'configuration'});
 assert.equal((await runDailyClassBackup({...f.args,currentKey:next})).status,'already-complete');assert.deepEqual([...f.objects],before);
 assert.equal((await runDailyClassBackup({...f.args,day:'2026-12-02',currentKey:next,findKey:id=>id===digest(next)?next:undefined})).status,'stored');
});
test('30-day retention is a read-only exact boundary plan and ignores unverified, future or foreign paths',async()=>{
 const f=fixture();const result=await runDailyClassBackup(f.args);assert.notEqual(result.status,'failed');if(result.status==='failed')return;
 const rows=['2026-11-01','2026-11-02','2026-12-01'].map(day=>({path:dailyBackupPaths(f.args.classId,day).receipt,receipt:JSON.stringify({...result.receipt,day}),payloadVerified:true}));
 rows.push({...rows[0],path:'unrelated/private.file'});rows.push({...rows[0],payloadVerified:false});rows.push({...rows[0],receipt:'{broken'});
 const before=[...f.objects],plan=planDailyBackupRetention('2026-12-01',rows);
 assert.equal(plan.cutoffDay,'2026-11-02');assert.deepEqual(plan.candidates,[dailyBackupPaths(f.args.classId,'2026-11-01').data,dailyBackupPaths(f.args.classId,'2026-11-01').receipt].sort());assert.equal(plan.ignored,3);assert.deepEqual([...f.objects],before);
 assert.equal(planDailyBackupRetention('2028-03-01',[]).cutoffDay,'2028-02-01');
 assert.throws(()=>planDailyBackupRetention('invalid',[]));assert.equal(parseDailyReceipt('x'.repeat(4097)),null);
 assert.deepEqual(await runDailyClassBackup({...f.args,day:'2026-02-30'}),{status:'failed',code:'configuration'});
});
