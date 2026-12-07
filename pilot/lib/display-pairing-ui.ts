export function hasPairedDisplay(devices:readonly {paired_at:string|null;expires_at:string|null;revoked_at:string|null}[],now:number=Date.now()){
 return devices.some(device=>!device.revoked_at&&!!device.paired_at&&!!device.expires_at&&Date.parse(device.expires_at)>now);
}
