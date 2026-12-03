export function validWeeks(first:number,last:number,max=25){return Number.isInteger(first)&&Number.isInteger(last)&&first>=1&&last>=first&&last<=Math.min(25,max);}
export function passportWeeks(first:number,last:number){return validWeeks(first,last)?Array.from({length:last-first+1},(_,index)=>first+index):[];}

export function passportStatus(check:{completed:boolean;missing_parent?:boolean}|undefined){return check?.completed?'completed':check?.missing_parent?'missing_parent':'not_started';}

export function passportProgress(plan:{id:string;first_week:number;last_week:number},students:readonly {id:string}[],checks:readonly {passport_id:string;student_id:string;week:number;completed:boolean}[],current:number|null,maxWeek=25){
 const weeks=passportWeeks(plan.first_week,plan.last_week).filter(week=>week<=maxWeek),roster=new Set(students.map(student=>student.id));
 const completed=new Set(checks.filter(check=>check.passport_id===plan.id&&roster.has(check.student_id)&&check.completed&&weeks.includes(check.week)).map(check=>`${check.student_id}:${check.week}`));
 const counts=new Map(weeks.map(week=>[week,students.filter(student=>completed.has(`${student.id}:${week}`)).length]));
 return {weeks,counts,current:current!==null&&weeks.includes(current)?{done:counts.get(current)??0,total:students.length}:null,students:students.map(student=>{const done=weeks.filter(week=>completed.has(`${student.id}:${week}`)).length;return {id:student.id,done,total:weeks.length,percent:weeks.length?Math.round(done/weeks.length*100):0};})};
}
