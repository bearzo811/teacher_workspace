import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
test('historical learning records remain own-class readable but inactive terms cannot be edited',async()=>{
 const db=new PGlite(),a='71000000-0000-4000-8000-000000000001',b='71000000-0000-4000-8000-000000000002';
 try{
  await db.exec(`create role anon;create role authenticated;create schema auth;
  create table auth.users(id uuid primary key,email_confirmed_at timestamptz);create table auth.identities(user_id uuid,provider text);
  create function auth.uid() returns uuid language sql as 'select (nullif(current_setting(''request.jwt.claims'',true),'''')::jsonb->>''sub'')::uuid';
  create function auth.jwt() returns jsonb language sql as 'select coalesce(nullif(current_setting(''request.jwt.claims'',true),''''),''{}'')::jsonb';grant usage on schema auth to authenticated;
  insert into auth.users values('${a}',now()),('${b}',now());insert into auth.identities values('${a}','google'),('${b}','google');`);
  const dir=new URL('../supabase/migrations/',import.meta.url);
  for(const file of (await readdir(dir)).filter(f=>/^\d{4}_.*\.sql$/.test(f)&&f.slice(0,4)<='0044'&&!f.startsWith('0021_')).sort())await db.exec(await readFile(new URL(file,dir),'utf8'));
  const login=async(id:string)=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:id,app_metadata:{provider:'google'}})]);await db.exec('set role authenticated');};
  await login(a);await db.query('select register_pilot_teacher()');
  const room=(await db.query<{id:string}>("select create_pilot_class('歷史測試班') id")).rows[0].id;
  await db.query("select configure_pilot_modules($1,array['passport','reading','homework'])",[room]);
  const student=(await db.query<{id:string}>("select add_pilot_student($1,1,'已移除測試學生') id",[room])).rows[0].id;
  const term=(await db.query<{id:string}>("select create_pilot_term($1,'舊學期','2026-09-01','2027-01-20') id",[room])).rows[0].id;
  const plan=(await db.query<{id:string}>("select create_pilot_passport($1,$2,'舊護照',3,16) id",[room,term])).rows[0].id;
  await db.query('select set_pilot_passport_check($1,$2,$3,3,true)',[room,plan,student]);
  await db.query("select set_pilot_reading_check($1,$2,$3,'newspaper','2026-09-01','completed')",[room,term,student]);
  const book=(await db.query<{id:string}>("select save_pilot_workbook($1,null,'數學','習作') id",[room])).rows[0].id;
  const assignment=(await db.query<{id:string}>("select save_pilot_assignment($1,$2,'2026-09-01',null,$3,'1–3',true,true) id",[room,term,book])).rows[0].id;
  await db.query("select save_pilot_contact_notes($1,$2,'2026-09-01','明天帶剪刀')",[room,term]);
  await db.exec('reset role');await db.query("insert into pilot_homework_checks(class_id,assignment_id,student_id,status) values($1,$2,$3,'pending')",[room,assignment,student]);await db.query('update pilot_assignments set archived=true where id=$1',[assignment]);await login(a);
  const next=(await db.query<{id:string}>("select create_pilot_term($1,'新學期','2027-02-01','2027-06-30') id",[room])).rows[0].id;
  await db.query('select activate_pilot_term($1)',[next]);await db.query('select archive_pilot_student($1)',[student]);
  for(const table of ['pilot_students','pilot_passport_checks','pilot_reading_checks','pilot_assignments','pilot_homework_checks','pilot_contact_days'])assert.equal((await db.query(`select * from ${table} where class_id=$1`,[room])).rows.length,1,table);
  await assert.rejects(db.query("select save_pilot_contact_notes($1,$2,'2026-09-01','不應修改')",[room,term]),/Active school day required/);
  assert.equal((await db.query<{notes:string}>('select notes from pilot_contact_days where class_id=$1',[room])).rows[0].notes,'明天帶剪刀');
  await assert.rejects(db.query('select set_pilot_passport_check($1,$2,$3,3,false)',[room,plan,student]),/access denied/i);
  await assert.rejects(db.query("select set_pilot_reading_check($1,$2,$3,'newspaper','2026-09-01','not_started')",[room,term,student]),/access denied/i);
  await login(b);await db.query('select register_pilot_teacher()');
  for(const table of ['pilot_terms','pilot_students','pilot_passport_checks','pilot_reading_checks','pilot_assignments','pilot_homework_checks','pilot_contact_days'])assert.equal((await db.query(`select * from ${table} where class_id=$1`,[room])).rows.length,0,table);
  await db.exec('reset role;set role anon');await assert.rejects(db.query('select * from pilot_reading_checks'),/permission denied/i);
 }finally{await db.close();}
});
