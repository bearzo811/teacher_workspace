// Node-only backup primitive. Never import into client components or log keys/payloads.
import {createCipheriv,createDecipheriv,createHash,randomBytes} from 'node:crypto';
import {maxExportBytes,validClassExport,inspectClassExport,type ClassExport} from './class-export';
const format='teacher-pilot-encrypted-backup/1',cipher='aes-256-gcm';
const maxPlainBytes=maxExportBytes*2+65536;
export const maxEncryptedBackupBytes=Math.ceil(maxPlainBytes*4/3)+4096;
type Encrypted={format:string;cipher:string;key_id:string;nonce:string;tag:string;data:string};
export function createBackupKey(){return randomBytes(32);}
function keyId(key:Uint8Array){if(key.byteLength!==32)throw new Error('Backup key must contain exactly 32 bytes');return createHash('sha256').update(key).digest('hex');}
function aad(id:string){return Buffer.from(`${format}\n${cipher}\n${id}`,'utf8');}
function validateExport(value:ClassExport,classId:string){
 if(!validClassExport(value,classId)||createHash('sha256').update(value.payload).digest('hex')!==value.sha256||inspectClassExport(value,classId).problems.length)throw new Error('Invalid backup export or checksum');
}
export function encryptClassBackup(value:ClassExport,classId:string,key:Uint8Array){
 validateExport(value,classId);const id=keyId(key),nonce=randomBytes(12),plain=Buffer.from(JSON.stringify(value),'utf8');
 if(plain.length>maxPlainBytes)throw new Error('Backup exceeds capacity');
 try{
  const encoder=createCipheriv(cipher,key,nonce);encoder.setAAD(aad(id));
  const data=Buffer.concat([encoder.update(plain),encoder.final()]);
  return JSON.stringify({format,cipher,key_id:id,nonce:nonce.toString('hex'),tag:encoder.getAuthTag().toString('hex'),data:data.toString('base64')} satisfies Encrypted);
 }finally{plain.fill(0);}
}
export function decryptClassBackup(encrypted:string,classId:string,key:Uint8Array):ClassExport{
 const id=keyId(key);
 if(typeof encrypted!=='string'||Buffer.byteLength(encrypted)>maxEncryptedBackupBytes)throw new Error('Invalid encrypted backup');
 let plain:Buffer|undefined;
 try{
  const box=JSON.parse(encrypted) as Encrypted;
  if(!box||typeof box!=='object'||Array.isArray(box)||Object.keys(box).sort().join(',')!=='cipher,data,format,key_id,nonce,tag'||box.format!==format||box.cipher!==cipher||box.key_id!==id||typeof box.nonce!=='string'||!/^[a-f0-9]{24}$/.test(box.nonce)||typeof box.tag!=='string'||!/^[a-f0-9]{32}$/.test(box.tag)||typeof box.data!=='string'||!box.data.length||box.data.length>Math.ceil(maxPlainBytes/3)*4||!/^[A-Za-z0-9+/]*={0,2}$/.test(box.data))throw new Error();
  const data=Buffer.from(box.data,'base64');if(data.toString('base64')!==box.data||data.length>maxPlainBytes)throw new Error();
  const decoder=createDecipheriv(cipher,key,Buffer.from(box.nonce,'hex'));decoder.setAAD(aad(id));decoder.setAuthTag(Buffer.from(box.tag,'hex'));
  plain=Buffer.concat([decoder.update(data),decoder.final()]);
  const value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(plain)) as ClassExport;
  validateExport(value,classId);return value;
 }catch{throw new Error('Backup cannot be decrypted or verified');}
 finally{plain?.fill(0);}
}
export function rotateClassBackup(encrypted:string,classId:string,oldKey:Uint8Array,newKey:Uint8Array){
 if(keyId(oldKey)===keyId(newKey))throw new Error('Rotation requires a different backup key');
 const value=decryptClassBackup(encrypted,classId,oldKey),rotated=encryptClassBackup(value,classId,newKey);
 if(decryptClassBackup(rotated,classId,newKey).payload!==value.payload)throw new Error('Backup key rotation verification failed');
 return rotated;
}
