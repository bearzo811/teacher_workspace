export type DeveloperClass={id:string;name:string;paused_at:string|null;created_at:string;modules:string[];students:number;has_term:boolean;pending_erasure:boolean;reset_archive:boolean};
export type DeveloperAccount={id:string;email:string|null;created_at:string;last_sign_in_at:string|null;active:boolean|null;welcome_revision:number;classes:DeveloperClass[]};
export type DeveloperEvent={id:string;actor_id:string;action:'welcome'|'reset'|'restore';target_teacher:string;class_id:string|null;class_name:string|null;note:string;created_at:string;paused_at:string|null};
export type ResetPlan={id:string;class_id:string;class_name:string;expires_at:string;counts:Record<string,number>;sha256:string;bytes:number};
export function adminPage(value:string|undefined){const number=Number(value??1);return Number.isSafeInteger(number)&&number>=1&&number<=10000?number:1;}
export function setupLabel(room:DeveloperClass){return room.paused_at?'已封存':room.students===0?'尚未加入學生':!room.has_term?'名冊已建立，尚未設學期':'名冊與學期已建立';}
export function developerMessage(error:{code?:string}|null|undefined){return error?.code==='40001'?'資料已變更或確認已過期，請重新載入後核對。':error?.code==='42501'?'沒有管理權限，請確認登入帳號。':'操作未完成，請重新載入核對，避免重複操作。';}
