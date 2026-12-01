import test from 'node:test';
import assert from 'node:assert/strict';
import type {get,put} from '@vercel/blob';
import {privateDailyBackupStore} from '../lib/daily-backup-store.server';
import {dailyBackupPaths} from '../lib/daily-backup.server';
test('private storage uses consistent reads, immutable writes and 30-day provider expiry',async()=>{
 const path=dailyBackupPaths('12345678-0000-4000-8000-123456789abc','2026-12-01').data;
 let object:string|null=null,ambiguous=false;
 const getMock:typeof get=async(p,options)=>{
  assert.equal(p,path);assert.equal(options.access,'private');assert.equal(options.useCache,false);
  if(object===null)return null;
  return {statusCode:200,stream:new ReadableStream({start(c){c.enqueue(new TextEncoder().encode(object!));c.close();}}),headers:new Headers(),blob:{url:'private',downloadUrl:'private',pathname:path,contentType:'application/json',contentDisposition:'',cacheControl:'',uploadedAt:new Date(),etag:'tag',size:Buffer.byteLength(object)}};
 };
 const putMock:typeof put=async(p,body,options)=>{
  assert.equal(p,path);assert.equal(options.access,'private');assert.equal(options.allowOverwrite,false);assert.equal(options.addRandomSuffix,false);assert.equal(options.ttlDays,30);
  if(object!==null)throw new Error('already exists');object=String(body);if(ambiguous)throw new Error('response lost');
  return {url:'private',downloadUrl:'private',pathname:path,contentType:'application/json',contentDisposition:'',etag:'tag'};
 };
 const store=privateDailyBackupStore('test-only',{get:getMock,put:putMock});
 assert.equal(await store.read(path),null);assert.equal(await store.create(path,'first'),true);
 assert.equal(await store.create(path,'replacement'),false);assert.equal(await store.read(path),'first');
 object=null;ambiguous=true;assert.equal(await store.create(path,'durable despite response loss'),false);assert.equal(await store.read(path),'durable despite response loss');
 await assert.rejects(store.read('https://untrusted.invalid/data'));await assert.rejects(store.create('other/path','x'));
 assert.throws(()=>privateDailyBackupStore(''));
});
