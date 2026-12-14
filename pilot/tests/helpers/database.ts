import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
/** Disposable PostgreSQL only; never takes cloud credentials. */
export async function testDatabase(revision:string,skipRevisions:string[]=[]){
 const db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create schema auth;
 create table auth.users(id uuid primary key,email_confirmed_at timestamptz);create table auth.identities(user_id uuid references auth.users(id) on delete cascade,provider text);
 create function auth.uid() returns uuid language sql as 'select (nullif(current_setting(''request.jwt.claims'',true),'''')::jsonb->>''sub'')::uuid';
 create function auth.jwt() returns jsonb language sql as 'select coalesce(nullif(current_setting(''request.jwt.claims'',true),''''),''{}'')::jsonb';grant usage on schema auth to authenticated;`);
 const directory=new URL('../../supabase/migrations/',import.meta.url);
 for(const file of (await readdir(directory)).filter(f=>/^\d{4}_.*\.sql$/.test(f)&&f.slice(0,4)<=revision&&!skipRevisions.includes(f.slice(0,4))&&!/^00(21|45|52|90)_/.test(f)).sort())await db.exec(await readFile(new URL(file,directory),'utf8'));
 const login=async(id:string)=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:id,app_metadata:{provider:'google'}})]);await db.exec('set role authenticated');};
 const teacher=async(id:string)=>{await db.exec('reset role');await db.query('insert into auth.users values($1,now());',[id]);await db.query("insert into auth.identities values($1,'google')",[id]);await login(id);await db.query('select register_pilot_teacher()');};
 return {db,login,teacher};
}
