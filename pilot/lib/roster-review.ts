export type RosterStudent={id:string;seat:number;name:string;deleted_at:string|null};
export function nextRosterSeat(students:readonly RosterStudent[]){const occupied=new Set(students.filter(row=>!row.deleted_at).map(row=>row.seat));for(let seat=1;seat<=99;seat++)if(!occupied.has(seat))return seat;return null;}
export function restoreRosterReason(student:RosterStudent,students:readonly RosterStudent[]){const active=students.filter(row=>!row.deleted_at);return active.length>=35?'名冊已滿 35 人':active.some(row=>row.seat===student.seat)?`座號 ${student.seat} 已被使用`:null;}
