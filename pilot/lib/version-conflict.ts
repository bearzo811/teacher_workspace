/** PT409 is an application conflict. Keep older installations compatible. */
export function isVersionConflict(error:{code?:string}|null|undefined){return error?.code==='PT409'||error?.code==='40001';}
