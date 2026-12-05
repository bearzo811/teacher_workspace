import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {PGlite} from '../pilot/node_modules/@electric-sql/pglite';
import {drizzle} from 'drizzle-orm/pglite';
// Disposable PostgreSQL exercises the real service transaction; no cloud credentials.
test('holiday changes move future homework atomically, retain records and never pull dates earlier',async()=>{
 const pg=new PGlite(),require=createRequire(import.meta.url);let versions=0;
 const settingsPath=require.resolve('../src/services/classSettingsService');
 const original=require.cache[settingsPath];
 require.cache[settingsPath]={id:settingsPath,filename:settingsPath,loaded:true,exports:{touchDisplayVersion:async()=>{versions++;}}} as NodeModule;
 const dbPath=require.resolve('../src/db');const previous=require.cache[dbPath];require.cache[dbPath]={id:dbPath,filename:dbPath,loaded:true,exports:{db:drizzle(pg)}} as NodeModule;
 try{
 await pg.exec(`create table terms(id uuid primary key,name text,school_year text,starts_on date,ends_on date,is_active boolean,created_at timestamptz,updated_at timestamptz);
 create table calendar_day_overrides(id uuid default gen_random_uuid() primary key,date date unique,is_holiday boolean,is_return_day boolean default false,created_at timestamptz default now(),updated_at timestamptz default now());
 create table homework(id uuid primary key,date date,contact_book_date date);
 create table homework_records(homework_id uuid,status text);
 insert into terms values(gen_random_uuid(),'測試','115','2027-03-01','2027-03-31',true,now(),now());
 insert into homework values('00000000-0000-4000-8000-000000000001','2027-03-08','2027-03-05');
 insert into homework_records values('00000000-0000-4000-8000-000000000001','completed');`);
 const {setDayHoliday}=require('../src/services/calendarService');
 assert.equal((await setDayHoliday({date:'2027-03-08',isHoliday:true})).rescheduled,1);
 assert.equal((await pg.query<{d:string}>("select date::text d from homework")).rows[0].d,'2027-03-09');
 await setDayHoliday({date:'2027-03-09',isHoliday:true});await setDayHoliday({date:'2027-03-08',isHoliday:false});
 assert.equal((await pg.query<{d:string}>("select date::text d from homework")).rows[0].d,'2027-03-10');
 assert.equal((await pg.query('select * from homework_records')).rows.length,1);
 await pg.exec("update homework set date='2027-03-31'");
 await assert.rejects(setDayHoliday({date:'2027-03-31',isHoliday:true}),/沒有下一個/);
 assert.equal((await pg.query("select * from calendar_day_overrides where date='2027-03-31'")).rows.length,0);
 assert.equal((await pg.query<{d:string}>("select date::text d from homework")).rows[0].d,'2027-03-31');
 assert.equal(versions,3);
 }finally{if(previous)require.cache[dbPath]=previous;else delete require.cache[dbPath];if(original)require.cache[settingsPath]=original;else delete require.cache[settingsPath];await pg.close();}
});
