import 'server-only';
import {pairingClientHash} from './pairing-source';
import {createClient} from '@supabase/supabase-js';
import {pilotConfig} from './config';
export function pairingGateway(headers:Headers){
 const key=process.env.PILOT_PAIRING_GATEWAY_KEY;
 if(!key||!/^[a-f0-9]{64}$/.test(key))throw new Error('Pairing gateway unavailable');
 const clientHash=pairingClientHash(headers,key,{vercel:process.env.VERCEL==='1',development:process.env.NODE_ENV==='development'});
 const {url,key:publicKey}=pilotConfig();
 return {clientHash,client:createClient(url,publicKey,{global:{headers:{'x-pilot-pairing-key':key}},auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}})};
}
