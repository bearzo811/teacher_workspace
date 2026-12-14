export type DisplayOpenFailure='capacity'|'history'|'class'|'connection';
export function displayOpenFailure(error:{message?:string}|null|undefined):DisplayOpenFailure{
 if(error?.message?.includes('Teacher computer limit'))return 'capacity';
 if(error?.message?.includes('history limit'))return 'history';
 if(error?.message?.includes('access denied'))return 'class';
 return 'connection';
}
