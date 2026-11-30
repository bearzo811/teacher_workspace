import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {exportFixture} from '../app/display/preview/export-fixture';
import {createBackupKey,encryptClassBackup,decryptClassBackup,rotateClassBackup,maxEncryptedBackupBytes} from '../lib/encrypted-backup.server';
test('encrypted backups preserve exact payload bytes and hide names and class metadata',()=>{
 const fixture=exportFixture(9),key=createBackupKey(),encrypted=encryptClassBackup(fixture.envelope,fixture.classId,key);
 assert.deepEqual(decryptClassBackup(encrypted,fixture.classId,key),fixture.envelope);
 assert.ok(!encrypted.includes(fixture.classId));assert.ok(!encrypted.includes('虛構'));assert.ok(!encrypted.includes('pilot_students'));
 assert.notEqual(encrypted,encryptClassBackup(fixture.envelope,fixture.classId,key),'fresh nonce for every encryption');
 assert.throws(()=>decryptClassBackup(encrypted,fixture.classId,createBackupKey()),/cannot be decrypted/);
 assert.throws(()=>decryptClassBackup(encrypted,'00000000-0000-4000-8000-000000000099',key),/cannot be decrypted/);
 const box=JSON.parse(encrypted);
 for(const field of ['data','nonce','tag','key_id']){const next=field==='data'?(box[field][0]==='A'?'B':'A'):(box[field][0]==='0'?'1':'0');const changed={...box,[field]:next+box[field].slice(1)};assert.throws(()=>decryptClassBackup(JSON.stringify(changed),fixture.classId,key),/cannot be decrypted/);}
 assert.throws(()=>decryptClassBackup(JSON.stringify({...box,data:box.data+'='}),fixture.classId,key),/cannot be decrypted/);
 assert.throws(()=>decryptClassBackup(JSON.stringify({...box,cipher:'aes-128-gcm'}),fixture.classId,key),/cannot be decrypted/);
 assert.throws(()=>decryptClassBackup(encrypted.slice(0,-1),fixture.classId,key),/cannot be decrypted/);
 assert.throws(()=>decryptClassBackup(JSON.stringify({...box,extra:'ignored?'}),fixture.classId,key),/cannot be decrypted/);
 assert.throws(()=>decryptClassBackup('x'.repeat(maxEncryptedBackupBytes+1),fixture.classId,key),/Invalid encrypted/);
 assert.throws(()=>encryptClassBackup({...fixture.envelope,sha256:'0'.repeat(64)},fixture.classId,key),/checksum/);
 assert.throws(()=>encryptClassBackup(fixture.envelope,fixture.classId,new Uint8Array(16)),/32 bytes/);
});
test('encryption never round-trips business JSON through JavaScript numbers',()=>{
 const fixture=exportFixture(1),payload=fixture.envelope.payload.replace('"schema_revision":41','"schema_revision":41,"large_test_id":9007199254740993');
 const envelope={...fixture.envelope,payload,bytes:Buffer.byteLength(payload),sha256:createHash('sha256').update(payload).digest('hex')},key=createBackupKey();
 assert.ok(payload.includes('9007199254740993'));
 assert.equal(decryptClassBackup(encryptClassBackup(envelope,fixture.classId,key),fixture.classId,key).payload,payload);
});
test('key rotation verifies the new ciphertext without altering the old backup',()=>{
 const fixture=exportFixture(1),oldKey=createBackupKey(),nextKey=createBackupKey(),backup=encryptClassBackup(fixture.envelope,fixture.classId,oldKey);
 const rotated=rotateClassBackup(backup,fixture.classId,oldKey,nextKey);
 assert.deepEqual(decryptClassBackup(rotated,fixture.classId,nextKey),fixture.envelope);
 assert.deepEqual(decryptClassBackup(backup,fixture.classId,oldKey),fixture.envelope);
 assert.throws(()=>decryptClassBackup(rotated,fixture.classId,oldKey),/cannot be decrypted/);
 assert.throws(()=>rotateClassBackup(backup,fixture.classId,oldKey,oldKey),/different backup key/);
 assert.throws(()=>rotateClassBackup(backup,fixture.classId,createBackupKey(),nextKey),/cannot be decrypted/);
});
