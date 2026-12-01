import {createClient} from '@supabase/supabase-js';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import {pilotConfig} from '../../../../lib/config';
import {authorizedBackupCron,parseBackupKeyring,runDailyBackupWorker} from '../../../../lib/daily-backup-worker.server';
import {privateDailyBackupStore} from '../../../../lib/daily-backup-store.server';
import {verifyIsolatedExport} from '../../../../scripts/isolated-export-verifier';

export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=300;
const reply=(body:object,status:number)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function GET(request:Request){
 if(!authorizedBackupCron(request.headers.get('authorization'),process.env.CRON_SECRET))return reply({error:'unauthorized'},401);
 if(process.env.PILOT_DAILY_BACKUP_ENABLED!=='true')return reply({enabled:false},503);
 let keys:ReturnType<typeof parseBackupKeyring>|undefined;
 try{
  const config=pilotConfig(),workerKey=process.env.PILOT_BACKUP_WORKER_KEY,token=process.env.BLOB_READ_WRITE_TOKEN;
  if(!workerKey||!/^[a-f0-9]{64}$/.test(workerKey)||!token)throw new Error();
  keys=parseBackupKeyring(process.env.PILOT_BACKUP_KEYRING);
  const client=createClient(config.url,config.key,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{'x-pilot-backup-key':workerKey},fetch:(url,options)=>fetch(url,{...options,signal:AbortSignal.timeout(30000)})}});
  const migrations=pathToFileURL(path.join(process.cwd(),'supabase','migrations')+path.sep);
  const result=await runDailyBackupWorker({rpc:(name,args)=>client.rpc(name,args),keyring:keys,store:privateDailyBackupStore(token),verifyRestore:(value,classId)=>verifyIsolatedExport(value,classId,migrations)});
  return reply(result,result.complete?200:503);
 }catch{return reply({complete:false,error:'configuration'},503);}
 finally{keys?.dispose();}
}
