import {readFile,lstat,open,unlink,realpath} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,isAbsolute,dirname,basename,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createBackupKey,encryptClassBackup,decryptClassBackup,rotateClassBackup,maxEncryptedBackupBytes} from '../lib/encrypted-backup.server';
import {maxExportBytes,type ClassExport} from '../lib/class-export';
import {verifyIsolatedExport} from './isolated-export-verifier';

async function readBounded(path:string,max:number){const info=await lstat(path);if(!info.isFile()||info.size>max)throw new Error('Expected a regular file within capacity');const bytes=await readFile(path);if(bytes.length>max)throw new Error('File exceeds capacity');return bytes;}
async function readKey(path:string){if(!isAbsolute(path))throw new Error('Use an absolute path for the separate backup key');const info=await lstat(path);if(!info.isFile()||(info.mode&0o077)!==0)throw new Error('Backup key must be a private regular file (mode 600)');const bytes=await readBounded(path,32);if(bytes.length!==32)throw new Error('Backup key must contain exactly 32 bytes');return bytes;}
async function writeNew(path:string,bytes:Uint8Array|string){
 const file=await open(path,'wx',0o600);
 try{await file.writeFile(bytes);await file.sync();}catch(error){await file.close();await unlink(path);throw error;}
 await file.close();
}
async function main(){
 const [command,...args]=process.argv.slice(2);
 if(command==='key'&&args.length===1){
  if(!isAbsolute(args[0]))throw new Error('Use an absolute path outside the repository for your backup key');
  const root=await realpath(fileURLToPath(new URL('../../',import.meta.url))),path=join(await realpath(dirname(resolve(args[0]))),basename(args[0]));if(path===root||path.startsWith(root+'/'))throw new Error('Keep the backup key outside the repository');
  const key=createBackupKey();try{await writeNew(path,key);}finally{key.fill(0);}
  process.stdout.write('Created a private backup key. Keep it separately; its contents are never printed.\n');return;
 }
 if(command==='encrypt'&&args.length===4){
  const [input,receiptHash,keyPath,output]=args;if(!/^[a-f0-9]{64}$/.test(receiptHash))throw new Error('Provide the SHA-256 from the export receipt');
  const payload=new TextDecoder('utf-8',{fatal:true}).decode(await readBounded(input,maxExportBytes)),snapshot=JSON.parse(payload);
  if(!snapshot.tables||typeof snapshot.tables!=='object'||Array.isArray(snapshot.tables))throw new Error('Invalid export tables');
  const value:ClassExport={id:snapshot.export_id,payload,sha256:receiptHash,bytes:Buffer.byteLength(payload),counts:Object.fromEntries(Object.entries(snapshot.tables).map(([name,rows])=>{if(!Array.isArray(rows))throw new Error('Invalid export rows');return [name,rows.length];}))};
  const key=await readKey(keyPath);let encrypted:string;
  try{encrypted=encryptClassBackup(value,snapshot.class?.id,key);const restored=decryptClassBackup(encrypted,snapshot.class?.id,key);if(restored.payload!==payload)throw new Error('Encrypted backup round trip failed');}finally{key.fill(0);}
  await writeNew(output,encrypted);process.stdout.write(JSON.stringify({kind:'local-encrypted-backup',bytes:Buffer.byteLength(encrypted),ciphertext_sha256:createHash('sha256').update(encrypted).digest('hex'),source_unchanged:true})+'\n');return;
 }
 if(command==='verify'&&args.length===3){
  const [input,classId,keyPath]=args,key=await readKey(keyPath);let value:ClassExport;
  try{const encrypted=new TextDecoder('utf-8',{fatal:true}).decode(await readBounded(input,maxEncryptedBackupBytes));value=decryptClassBackup(encrypted,classId,key);}finally{key.fill(0);}
  const result=await verifyIsolatedExport(value,classId);process.stdout.write(JSON.stringify({kind:'encrypted-backup-isolated-verification',verification:result},null,2)+'\n');return;
 }
 if(command==='rotate'&&args.length===5){
  const [input,classId,oldKeyPath,newKeyPath,output]=args,oldKey=await readKey(oldKeyPath);let newKey:Buffer|undefined,rotated:string;
  try{newKey=await readKey(newKeyPath);const encrypted=new TextDecoder('utf-8',{fatal:true}).decode(await readBounded(input,maxEncryptedBackupBytes));rotated=rotateClassBackup(encrypted,classId,oldKey,newKey);}finally{oldKey.fill(0);newKey?.fill(0);}
  await writeNew(output,rotated);process.stdout.write(JSON.stringify({kind:'local-backup-key-rotation',bytes:Buffer.byteLength(rotated),ciphertext_sha256:createHash('sha256').update(rotated).digest('hex'),original_backup_retained:true,plaintext_file_created:false})+'\n');return;
 }
 throw new Error('Usage: key ABSOLUTE_KEY_PATH | encrypt EXPORT_JSON RECEIPT_SHA256 KEY_PATH NEW_BACKUP_PATH | verify ENCRYPTED_BACKUP CLASS_ID KEY_PATH | rotate BACKUP CLASS_ID OLD_KEY NEW_KEY NEW_BACKUP');
}
void main().catch(()=>{process.stderr.write('Backup operation failed. Check command arguments, receipt hash, key permissions and available output path. No existing file was overwritten; no cloud restore was attempted.\n');process.exitCode=1;});
