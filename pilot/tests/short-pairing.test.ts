import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {testDatabase} from './helpers/database';
import {normalizePairingCode,formatPairingCode} from '../lib/pairing-code';
import {pairingClientHash} from '../lib/pairing-source';
test('six-digit pairing remains one-use and class-bound, survives retries safely and accounts failed guesses outside rollback',async()=>{
 const {db,teacher,login}=await testDatabase('0062'),a=randomUUID(),b=randomUUID(),key='a'.repeat(64),ip='b'.repeat(64),fresh='c'.repeat(64);
 const one=async<T=any>(sql:string,args:unknown[]=[])=> (await db.query<{v:T}>(sql,args)).rows[0].v;
 const gateway=async()=>{await db.exec('reset role');await db.query("select set_config('request.headers',$1,false)",[JSON.stringify({'x-pilot-pairing-key':key})]);await db.exec('set role anon');};
 const create=async(room:string)=>one("select create_pilot_display_pairing_short($1,'虛構白板') v",[room]);
 try{
 await teacher(a);const room=await one<string>("select create_pilot_class_with_roster('虛構A',array['A生']) v");
 const legacy=await one("select create_pilot_display_pairing($1,'原有長碼') v",[room]);
 await assert.rejects(create(room),/unavailable/);
 await db.exec('reset role');await db.query('insert into pilot_private.pairing_gateway(key_hash,enabled) values($1,true)',[createHash('sha256').update(key).digest('hex')]);
 await login(a);const pair=await create(room);assert.match(pair.code,/^\d{6}$/);
 await teacher(b);const otherRoom=await one<string>("select create_pilot_class_with_roster('虛構B',array['B生']) v"),otherPair=await create(otherRoom);
 assert.notEqual(pair.code,otherPair.code);await assert.rejects(create(room),/access denied/);
 await db.exec('reset role;set role anon');await assert.rejects(db.query('select pair_pilot_display_short($1,$2)',[pair.code,ip]),/gateway/);
 await gateway();
 for(let i=0;i<5;i++)assert.equal((await one('select pair_pilot_display_short($1,$2) v',['invalid',ip])).error,'invalid');
 const limited=await one('select pair_pilot_display_short($1,$2) v',[pair.code,ip]);assert.equal(limited.error,'limited');assert.equal(limited.retry_after,600);
 const paired=await one('select pair_pilot_display_short($1,$2) v',[pair.code,fresh]);assert.match(paired.token,/^[a-f0-9]{64}$/);assert.equal(paired.class_name,'虛構A');
 assert.equal((await one('select get_pilot_display_context($1) v',[paired.token])).class_name,'虛構A');
 assert.equal((await one('select pair_pilot_display_short($1,$2) v',[pair.code,fresh])).error,'invalid');
 const otherToken=await one('select pair_pilot_display_short($1,$2) v',[otherPair.code,fresh]);assert.equal((await one('select get_pilot_display_context($1) v',[otherToken.token])).class_name,'虛構B');
 const legacyToken=await one('select pair_pilot_display($1) v',[legacy.code]);assert.match(legacyToken.token,/^[a-f0-9]{64}$/,'pending legacy codes remain compatible');
 await login(a);await db.query('select revoke_pilot_display($1,$2)',[room,pair.device_id]);await gateway();await assert.rejects(db.query('select get_pilot_display_context($1)',[paired.token]),/access denied/);
 // Advancing the private clock expires codes and releases the network cooldown.
 await login(a);const expired=await create(room);
 await db.exec("reset role;create or replace function pilot_private.pairing_now() returns timestamptz language sql volatile set search_path='' as $$select clock_timestamp()+interval '11 minutes'$$");
 await gateway();assert.equal((await one('select pair_pilot_display_short($1,$2) v',[expired.code,ip])).error,'invalid');
 await login(a);const newPair=await create(room);await gateway();assert.match((await one('select pair_pilot_display_short($1,$2) v',[newPair.code,ip])).token,/^[a-f0-9]{64}$/);
 await login(a);const stopped=await create(room);await db.exec('reset role');await db.query('update pilot_teachers set active=false where id=$1',[a]);await gateway();assert.equal((await one('select pair_pilot_display_short($1,$2) v',[stopped.code,fresh])).error,'invalid');
 // Global cap also prevents rotating the network hash from bypassing all limits.
 await db.exec("reset role;create or replace function pilot_private.pairing_now() returns timestamptz language sql volatile set search_path='' as $$select clock_timestamp()+interval '30 minutes'$$");await gateway();
 for(let i=0;i<100;i++)await one('select pair_pilot_display_short($1,$2) v',['invalid',i.toString(16).padStart(64,'0')]);
 const global=await one('select pair_pilot_display_short($1,$2) v',['invalid',fresh]);assert.equal(global.error,'limited');assert.equal(global.retry_after,60);
 await db.exec('reset role');assert.equal(await one<number>("select attempts v from pilot_private.pairing_buckets where bucket='global'"),101);
 await db.exec('set role anon');await assert.rejects(db.query('select * from pilot_private.pairing_gateway'),/permission denied/);
 }finally{await db.close()}
});
test('leading zeroes, grouped digits and fullwidth input work; production never trusts caller-controlled IP fallbacks',()=>{
 assert.equal(normalizePairingCode('０１２ ３４５'),'012345');assert.equal(formatPairingCode('012345'),'012 345');assert.equal(normalizePairingCode('123-456'),'123456');
 for(const bad of ['12345','1234567','123a56','1e0000',''])assert.equal(normalizePairingCode(bad),null);
 const key='f'.repeat(64),env={vercel:true,development:false};
 assert.throws(()=>pairingClientHash(new Headers({'x-forwarded-for':'1.2.3.4'}),key,env));
 assert.throws(()=>pairingClientHash(new Headers({'x-vercel-forwarded-for':'1.2.3.4, 9.8.7.6'}),key,env));
 const hash=pairingClientHash(new Headers({'x-vercel-forwarded-for':'1.2.3.4'}),key,env);assert.match(hash,/^[a-f0-9]{64}$/);assert.notEqual(hash,'1.2.3.4');
 assert.throws(()=>pairingClientHash(new Headers(),key,{vercel:false,development:false}));
});
