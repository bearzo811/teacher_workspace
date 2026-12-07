import {createHmac} from 'node:crypto';
import {isIP} from 'node:net';
/** Only platform-overwritten Vercel headers may identify a production source. */
export function pairingClientHash(headers:Headers,key:string,environment:{vercel:boolean;development:boolean}){
 if(!/^[a-f0-9]{64}$/.test(key))throw new Error('Pairing gateway unavailable');
 const ip=environment.vercel?headers.get('x-vercel-forwarded-for')?.trim():environment.development?'127.0.0.1':null;
 if(!ip||!isIP(ip))throw new Error('Trusted network address unavailable');
 return createHmac('sha256',key).update(`pilot-pairing-ip:${ip.toLowerCase()}`).digest('hex');
}
