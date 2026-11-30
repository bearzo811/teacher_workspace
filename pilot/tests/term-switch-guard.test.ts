import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
test('atomic term switch rejects stale and ABA snapshots, preserves targets on rejection and denies bypass',async()=>{
 const db=new PGlite(),a='72000000-0000-4000-8000-000000000001',b='72000000-0000-4000-8000-000000000002';
 try{
  await db.exec(`create role anon;create role authenticated;create schema auth;
   create table auth.users(id uuid primary key,email_confirmed_at timestamptz);create table auth.identities(user_id uuid,provider text);
   create function auth.uid() returns uuid language sql as 'select (nullif(current_setting(''request.jwt.claims'',true),'''')::jsonb->>''sub'')::uuid';
   create function auth.jwt() returns jsonb language sql as 'select coalesce(nullif(current_setting(''request.jwt.claims'',true),''''),''{}'')::jsonb';grant usage on schema auth to authenticated;
   insert into auth.users values('${a}',now()),('${b}',now());insert into auth.identities values('${a}','google'),('${b}','google');`);
  const dir=new URL('../supabase/migrations/',import.meta.url);
  for(const file of (await readdir(dir)).filter(f=>/^\d{4}_.*\.sql$/.test(f)&&f.slice(0,4)<='0004').sort())await db.exec(await readFile(new URL(file,dir),'utf8'));
  const login=async(id:string)=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:id,app_metadata:{provider:'google'}})]);await db.exec('set role authenticated');};
  await login(a);await db.query('select register_pilot_teacher()');
  const room=(await db.query<{id:string}>("select create_pilot_class('切換測試班') id")).rows[0].id;
  const terms:string[]=[];for(const name of ['第一學期','第二學期','第三學期'])terms.push((await db.query<{id:string}>("select create_pilot_term($1,$2,'2026-09-01','2027-01-20') id",[room,name])).rows[0].id);
  await db.exec('reset role');await db.exec(await readFile(new URL('0046_term_switch_guard.sql',dir),'utf8'));await login(a);
  const context=async()=>(await db.query<{data:{version:string;active_term:string;terms:{id:string;active:boolean;name:string}[]}}>('select get_pilot_term_switch_context($1) data',[room])).rows[0].data;
  const first=await context();assert.equal(first.active_term,terms[0]);assert.equal(first.terms.filter(t=>t.active).length,1);
  await db.query('select activate_pilot_term_checked($1,$2)',[terms[1],first.version]);
  await assert.rejects(db.query('select activate_pilot_term_checked($1,$2)',[terms[2],first.version]),{code:'40001'});
  assert.equal((await context()).active_term,terms[1]);
  await db.query('select activate_pilot_term_checked($1,$2)',[terms[1],first.version]); // harmless retry
  await db.query('select activate_pilot_term_checked($1,$2)',[terms[0],(await context()).version]);
  await assert.rejects(db.query('select activate_pilot_term_checked($1,$2)',[terms[2],first.version]),{code:'40001'},'A→B→A does not revive an old token');
  const beforeEdit=await context();await db.query("select update_pilot_term($1,'改名','2026-09-01','2027-01-20')",[terms[2]]);
  await assert.rejects(db.query('select activate_pilot_term_checked($1,$2)',[terms[2],beforeEdit.version]),{code:'40001'});
  const afterEdit=await context();assert.equal(afterEdit.terms.find(t=>t.id===terms[2])?.name,'改名');
  await db.query('select activate_pilot_term_checked($1,$2)',[terms[2],afterEdit.version]);
  await assert.rejects(db.query('select activate_pilot_term($1)',[terms[0]]),/permission denied/i);
  await assert.rejects(db.query('select * from pilot_private.term_switch_versions'),/permission denied/i);
  await login(b);await db.query('select register_pilot_teacher()');
  await assert.rejects(db.query('select get_pilot_term_switch_context($1)',[room]),{code:'42501'});
  await assert.rejects(db.query('select activate_pilot_term_checked($1,$2)',[terms[0],afterEdit.version]),{code:'42501'});
  await db.exec('reset role;set role anon');await assert.rejects(db.query('select get_pilot_term_switch_context($1)',[room]),/permission denied/i);
  await login(a);assert.equal((await context()).active_term,terms[2]);
 }finally{await db.close();}
});
