export function normalizePairingCode(value:string){const normalized=value.replace(/[\s-]/g,'').replace(/[０-９]/g,char=>String.fromCharCode(char.charCodeAt(0)-0xfee0));return /^[0-9]{6}$/.test(normalized)?normalized:null;}
export function formatPairingCode(value:string){return /^[0-9]{6}$/.test(value)?`${value.slice(0,3)} ${value.slice(3)}`:value;}
