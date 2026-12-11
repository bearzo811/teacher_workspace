import {validDate} from './calendar';
export type HomeworkException={assignment_id:string;student_id:string;kind:'exempt'|'extended'|'normal';due_day:string|null;version:number;note?:string;origin?:'manual'|'absence'};
export function effectiveHomework(assignment:{id:string;due_day:string},student:string,exceptions:readonly HomeworkException[]){
 const rule=exceptions.find(e=>e.assignment_id===assignment.id&&e.student_id===student);
 return {exempt:rule?.kind==='exempt',due_day:rule?.kind==='extended'&&rule.due_day?rule.due_day:assignment.due_day,version:rule?.version??0};
}
export function validHomeworkExtension(original:string,extended:string){return validDate(original)&&validDate(extended)&&extended>original&&extended<='2100-12-31';}

export type ArrangedAssignment={id:string;due_day:string;exceptions?:HomeworkException[]};
export function arrangedHomework(a:ArrangedAssignment,student:string){return effectiveHomework(a,student,a.exceptions??[]);}
export function homeworkDueOn(a:ArrangedAssignment,student:string,day:string){const rule=arrangedHomework(a,student);return !rule.exempt&&rule.due_day===day;}
