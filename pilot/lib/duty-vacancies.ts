export type DutyVacancy={studentId:string;name:string;seat:number;jobs:string[]};
/** Only the caller's current published plan/day is supplied; no new assignments. */
export function dutyVacancies(students:readonly {id:string;name:string;seat:number;deleted_at?:string|null}[],absent:readonly {student_id:string;absent:boolean}[],jobs:readonly {id:string;student_id:string;job_name:string}[],covered:readonly {assignment_id:string}[]):DutyVacancy[]{
 const away=new Set(absent.filter(a=>a.absent).map(a=>a.student_id)),taken=new Set(covered.map(c=>c.assignment_id));
 return students.filter(s=>!s.deleted_at&&away.has(s.id)).sort((a,b)=>a.seat-b.seat).flatMap(s=>{const names=jobs.filter(j=>j.student_id===s.id&&!taken.has(j.id)).map(j=>j.job_name);return names.length?[{studentId:s.id,name:s.name,seat:s.seat,jobs:names}]:[];});
}
