import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,stat,chmod,symlink,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomUUID} from 'node:crypto';
import {exportFixture} from '../app/display/preview/export-fixture';
const execute=promisify(execFile),cli=fileURLToPath(new URL('../scripts/encrypted-class-backup.ts',import.meta.url));
test('backup CLI keeps keys outside the repository, refuses overwrites, and never certifies partial fixtures',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'pilot-backup-test-')),repo=fileURLToPath(new URL('../../',import.meta.url)),unexpected=join(repo,'pilot',`test-key-${randomUUID()}`);
 const run=(...args:string[])=>execute(process.execPath,['--import','tsx',cli,...args],{cwd:repo});
 try{
  const key=join(directory,'private.key'),output=join(directory,'export.backup'),input=join(directory,'export.json'),fixture=exportFixture(1);
  await run('key',key);assert.equal((await stat(key)).size,32);assert.equal((await stat(key)).mode&0o777,0o600);
  await assert.rejects(run('key',key));
  await symlink(repo,join(directory,'repository-alias'),'dir');
  await assert.rejects(run('key',join(directory,'repository-alias','pilot',basename(unexpected))));
  await assert.rejects(stat(unexpected),{code:'ENOENT'});
  await writeFile(input,fixture.envelope.payload);
  await run('encrypt',input,fixture.envelope.sha256,key,output);assert.equal((await stat(output)).mode&0o777,0o600);
  const original=await readFile(output);await assert.rejects(run('encrypt',input,fixture.envelope.sha256,key,output));assert.deepEqual(await readFile(output),original);
  const nextKey=join(directory,'next.key'),rotated=join(directory,'rotated.backup');await run('key',nextKey);
  await run('rotate',output,fixture.classId,key,nextKey,rotated);assert.deepEqual(await readFile(output),original);assert.equal((await stat(rotated)).mode&0o777,0o600);
  await assert.rejects(run('rotate',output,fixture.classId,key,nextKey,rotated));
  await assert.rejects(run('verify',output,fixture.classId,key),'partial visual fixture cannot pass a complete isolated restore');
  await chmod(key,0o644);await assert.rejects(run('encrypt',input,fixture.envelope.sha256,key,join(directory,'unsafe.backup')));await chmod(key,0o600);
  await symlink(key,join(directory,'linked.key'));await assert.rejects(run('encrypt',input,fixture.envelope.sha256,join(directory,'linked.key'),join(directory,'linked.backup')));
 }finally{await rm(directory,{recursive:true,force:true});await rm(unexpected,{force:true});}
});
