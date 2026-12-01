import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {drizzle} from 'drizzle-orm/pglite';
import {setGamificationEffect} from '../src/services/gamificationService';
import {purchaseShopItemAtomically} from '../src/services/shopService';
import * as schema from '../src/db/schema';
test('legacy service serializes actual effects, forgives debt and never recharges a clipped deduction',async()=>{
 const pg=new PGlite();
 try {
  await pg.exec(`create table student_game_profiles(student_id uuid primary key,xp_total integer not null default 0,coin_net integer not null default 0,started_at timestamptz not null default now(),created_at timestamptz not null default now(),updated_at timestamptz not null default now());
  create table gamification_effects(effect_key text primary key,student_id uuid,currency text,source_type text,source_id text,effect_type text,amount integer,applied_amount integer,rule_snapshot text default '{}',created_at timestamptz default now(),updated_at timestamptz default now());
  create table gamification_ledger(id uuid primary key default gen_random_uuid(),student_id uuid,effect_key text,currency text,delta integer,balance_after integer,reason text,metadata text,created_at timestamptz default now());`);
  await pg.exec(`create table students(id uuid primary key,name text not null,seat_number integer,is_active boolean default true,created_at timestamptz default now());
  create table shop_items(id uuid primary key default gen_random_uuid(),name text,icon text default '🎁',price integer,min_level integer default 1,kind text default 'physical',description text default '',stock integer,is_active boolean default true,created_at timestamptz default now(),updated_at timestamptz default now());
  create table student_rewards(id uuid primary key default gen_random_uuid(),student_id uuid,item_id uuid,item_name text,item_icon text,kind text,description text,price_paid integer,source text,status text default 'available',requested_at timestamptz,redeemed_at timestamptz,revoked_at timestamptz,created_at timestamptz default now(),updated_at timestamptz default now());
  create table student_reward_history(id uuid default gen_random_uuid(),reward_id uuid,action text,actor text,note text,created_at timestamptz default now());`);
  const database=drizzle(pg,{schema}),studentId=crypto.randomUUID();
  await pg.query('insert into student_game_profiles(student_id,coin_net) values($1,-633)',[studentId]);
  const apply=(key:string,amount:number)=>setGamificationEffect({studentId,effectKey:key,amount,currency:'coins',sourceType:'test',sourceId:key,effectType:'test',reason:'隔離測試'},database as never);
  const balance=async()=>(await pg.query<{coin_net:number}>('select coin_net from student_game_profiles')).rows[0].coin_net;
  await apply('award',8);assert.equal(await balance(),8);
  await apply('spend',-7);await apply('award',0);assert.equal(await balance(),0);
  await apply('award',8);assert.equal(await balance(),1);await apply('award',8);assert.equal(await balance(),1);
  await apply('penalty',-5);assert.equal(await balance(),0);
  await apply('new-award',8);await apply('penalty',-5);assert.equal(await balance(),8);
  await apply('penalty',0);assert.equal(await balance(),9,'refund is only the one coin charged');
  await pg.query("insert into students(id,name,seat_number) values($1,'虛構學生',1)",[studentId]);
  const itemId=crypto.randomUUID();await pg.query("insert into shop_items(id,name,price,stock) values($1,'隔離商品',8,2)",[itemId]);
  await purchaseShopItemAtomically({studentId,itemId},100,database as never);assert.equal(await balance(),1);
  await assert.rejects(purchaseShopItemAtomically({studentId,itemId},100,database as never),/金幣不足/);
  assert.equal((await pg.query<{count:number}>('select count(*)::integer count from student_rewards')).rows[0].count,1);
  assert.equal((await pg.query<{stock:number}>('select stock from shop_items')).rows[0].stock,1);
  assert.equal((await pg.query<{total:number}>("select sum(delta)::integer total from gamification_ledger where currency='coins'")).rows[0].total-633,1);
 }finally{await pg.close()}
});
