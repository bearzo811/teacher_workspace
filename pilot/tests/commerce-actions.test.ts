import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
const require=createRequire(import.meta.url);
test('commerce actions retain request fields, report uncertain results, validate intent and never require teacher login',async()=>{
 const paths=['next/headers','next/navigation','next/cache','../lib/display'].map(p=>require.resolve(p)),old=paths.map(p=>require.cache[p]);
 const flags=['PILOT_DISPLAY_SHOP_ENABLED','PILOT_DISPLAY_BACKPACK_ENABLED'],env=flags.map(k=>process.env[k]);
 let token:string|undefined='fixture-device',error:unknown=null,data:unknown=randomUUID(),fail=false;const calls:{name:string;args:Record<string,unknown>}[]=[];
 const exports=[{cookies:async()=>({get:()=>token?{value:token}:undefined})},{redirect:()=>{throw Error('Unexpected navigation');}},{revalidatePath:()=>{throw Error('Unexpected full-page refresh');}},{displayCookie:'device',displayClient:()=>({rpc:async(name:string,args:Record<string,unknown>)=>{calls.push({name,args});if(fail)throw Error('Lost connection');return {error,data};}})}];
 paths.forEach((path,i)=>{require.cache[path]={exports:exports[i]} as NodeModule;});
 try{
 flags.forEach(k=>process.env[k]='true');
 const {purchaseDisplayReward}=require('../app/display/shop/actions'),{requestDisplayRewardUse}=require('../app/display/backpack/actions');
 const input={kind:'purchase',student:randomUUID(),resource:randomUUID(),request:randomUUID(),offer:1,price:3};
 assert.deepEqual(await purchaseDisplayReward(input),{ok:true});assert.deepEqual(await purchaseDisplayReward(input),{ok:true});
 assert.equal(calls[0].args.request_key,calls[1].args.request_key);assert.equal(calls[0].name,'buy_pilot_display_reward');assert.equal(calls[0].args.expected_price,3);
 error={code:'',message:'Failed to fetch'};assert.equal((await purchaseDisplayReward(input)).ok,false);assert.equal((await purchaseDisplayReward(input)).refresh,undefined);
 error={code:'23514',message:'Product offer changed'};assert.equal((await purchaseDisplayReward(input)).refresh,true);
 error=null;data=null;assert.equal((await purchaseDisplayReward(input)).ok,false,'missing purchase receipt is not a confirmed success');
 const use={kind:'use',student:input.student,resource:randomUUID(),request:randomUUID(),version:1};assert.deepEqual(await requestDisplayRewardUse(use),{ok:true});
 assert.equal(calls.at(-1)!.name,'request_pilot_display_reward');assert.equal(calls.at(-1)!.args.expected_version,1);
 fail=true;assert.equal((await requestDisplayRewardUse(use)).ok,false);fail=false;
 const before=calls.length;for(const invalid of [{...input,price:-1},{...input,student:'bad'},use])assert.equal((await purchaseDisplayReward(invalid)).ok,false);
 assert.equal((await requestDisplayRewardUse(input)).ok,false);assert.equal(calls.length,before);
 token=undefined;assert.equal((await purchaseDisplayReward(input)).ok,false);assert.equal((await requestDisplayRewardUse(use)).ok,false);assert.equal(calls.length,before);
 token='fixture-device';flags.forEach(k=>process.env[k]='false');assert.equal((await purchaseDisplayReward(input)).ok,false);assert.equal((await requestDisplayRewardUse(use)).ok,false);assert.equal(calls.length,before);
 }finally{paths.forEach((path,i)=>{if(old[i])require.cache[path]=old[i];else delete require.cache[path];});flags.forEach((key,i)=>{if(env[i]===undefined)delete process.env[key];else process.env[key]=env[i];});}
});
