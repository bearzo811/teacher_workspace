import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {testDatabase} from './helpers/database';
import {defaultRewardRules} from '../lib/reward-rules';
import {clearCommerceIntent,awaitCommerceResult,commerceStorageKey,readCommerceIntent,validCommerceIntent} from '../lib/commerce-request';
for(const mode of ['cloud','progressive'])test(`purchase → backpack → request → return → request → redeem, failure and device isolation (${mode})`,async()=>{
 const {db,teacher,login}=await testDatabase('0065',mode==='cloud'?['0059']:[]),owner=randomUUID(),other=randomUUID(),token='c'.repeat(64);
 try{
 await teacher(owner);const room=(await db.query<{id:string}>("select create_pilot_class_with_modules('交易測試班',array['rewards']) id")).rows[0].id;
 const student=(await db.query<{id:string}>("select add_pilot_student($1,1,'虛構學生') id",[room])).rows[0].id;
 await db.query('select save_pilot_reward_rules($1,$2,0)',[room,JSON.stringify(defaultRewardRules)]);
 await db.query("select adjust_pilot_rewards($1,$2,gen_random_uuid(),10,0,'交易測試')",[room,student]);
 const item=(await db.query<{id:string}>("select save_pilot_shop_item($1,null,gen_random_uuid(),0,'點歌','🎤','privilege','測試',3,1,1) id",[room])).rows[0].id;
 await db.query('select configure_pilot_shop($1,true,0)',[room]);
 await db.exec('reset role');const device=randomUUID();await db.query("insert into pilot_display_devices(id,class_id,name,code_expires_at,created_by,token_hash,paired_at,expires_at) values($1,$2,'隔離測試',now(),$3,encode(sha256(convert_to($4,'UTF8')),'hex'),now(),now()+interval '1 day')",[device,room,owner,token]);
 await db.exec('set role anon');const key=randomUUID();
 const buy=()=>db.query<{id:string}>('select buy_pilot_display_reward($1,$2,$3,$4,1,3) id',[token,student,item,key]);
 const reward=(await buy()).rows[0].id;assert.equal((await buy()).rows[0].id,reward,'lost response retry returns same reward even after stock reaches zero');
 await assert.rejects(db.query('select buy_pilot_display_reward($1,$2,$3,gen_random_uuid(),1,3)',[token,student,item]),/sold out/i);
 const pack=async()=> (await db.query<{v:{total:number;rewards:{id:string;status:string;version:number}[]}}>('select get_pilot_display_backpack($1,$2,1) v',[token,student])).rows[0].v;
 assert.equal((await pack()).total,1);assert.equal((await pack()).rewards[0].status,'available');
 const useKey=randomUUID();const request=(requestId:string,version:number)=>db.query('select request_pilot_display_reward($1,$2,$3,$4,$5)',[token,student,reward,requestId,version]);
 await request(useKey,1);await request(useKey,1);assert.equal((await pack()).rewards[0].status,'requested');
 await assert.rejects(db.query("select manage_pilot_reward($1,$2,$3,gen_random_uuid(),2,'redeem','越權')",[room,student,reward]),/permission|denied/i);
 await login(owner);await db.query("select manage_pilot_reward($1,$2,$3,gen_random_uuid(),2,'return','退回測試')",[room,student,reward]);
 await db.exec('reset role;set role anon');assert.equal((await pack()).rewards[0].version,3);
 await request(useKey,1);assert.equal((await pack()).rewards[0].status,'available','old request cannot create a new use after teacher returns it');
 const newUse=randomUUID();await request(newUse,3);await login(owner);
 const redeemKey=randomUUID();await db.query("select manage_pilot_reward($1,$2,$3,$4,4,'redeem','測試核銷')",[room,student,reward,redeemKey]);await db.query("select manage_pilot_reward($1,$2,$3,$4,4,'redeem','測試核銷')",[room,student,reward,redeemKey]);
 const balance=(await db.query<{coin_net:string;xp_total:string}>('select coin_net,xp_total from pilot_reward_balances where student_id=$1',[student])).rows[0];assert.equal(Number(balance.coin_net),7);assert.equal(Number(balance.xp_total),0);
 assert.equal((await db.query('select * from pilot_purchase_receipts where class_id=$1',[room])).rows.length,1);
 assert.equal((await db.query("select * from pilot_reward_history where reward_id=$1 and action='redeem'",[reward])).rows.length,1);
 await db.exec('reset role;set role anon');assert.equal((await pack()).total,0,'used rewards excluded before paging');
 await teacher(other);const foreign=(await db.query<{id:string}>("select create_pilot_class_with_modules('別班',array['rewards']) id")).rows[0].id;const peer=(await db.query<{id:string}>("select add_pilot_student($1,1,'別班') id",[foreign])).rows[0].id;
 await db.exec('reset role;set role anon');await assert.rejects(db.query('select get_pilot_display_backpack($1,$2,1)',[token,peer]),/denied/i);
 await db.exec('reset role');await db.query('update pilot_display_devices set revoked_at=now() where id=$1',[device]);await db.exec('set role anon');await assert.rejects(buy(),/denied/i);
 }finally{await db.close();}
});
test('durable intent retains original offer and scopes repeat uses to reward version',()=>{
 const student=randomUUID(),resource=randomUUID(),intent={kind:'purchase' as const,student,resource,request:randomUUID(),offer:1,price:3};
 assert.deepEqual(readCommerceIntent(JSON.stringify(intent),'purchase',student,resource),intent);
 assert.throws(()=>readCommerceIntent(JSON.stringify(intent),'purchase',randomUUID(),resource));
 assert.equal(validCommerceIntent({...intent,price:-1}),false);
 assert.notEqual(commerceStorageKey('use',student,resource,1),commerceStorageKey('use',student,resource,3));
});

test('response deadline leaves transaction outcome unknown rather than reporting failure or success',async()=>{
 await assert.rejects(awaitCommerceResult(new Promise(()=>{}),5),/not confirmed/);
 assert.deepEqual(await awaitCommerceResult(Promise.resolve({ok:true}),50),{ok:true});
});

test('a late response clears only its own saved operation',()=>{
 const first={kind:'purchase' as const,student:randomUUID(),resource:randomUUID(),request:randomUUID(),offer:1,price:3},next={...first,request:randomUUID()};
 let saved:string|null=JSON.stringify(next);const storage={getItem:()=>saved,removeItem:()=>{saved=null;}};
 assert.equal(clearCommerceIntent(storage,'fixture',first),false);assert.deepEqual(JSON.parse(saved!),next);
 assert.equal(clearCommerceIntent(storage,'fixture',next),true);assert.equal(saved,null);
});
