import {validDate} from './calendar';
export function validAttendanceDay(day:string){return validDate(day)&&day>='2000-01-01'&&day<='2100-12-31';}
export function attendanceSummary(students:readonly {id:string;seat:number;name:string}[],records:readonly {student_id:string;absent:boolean}[]){
 const states=new Map(records.map(record=>[record.student_id,record.absent]));
 const absentStudents=students.filter(student=>states.get(student.id)===true);
 return {present:students.filter(student=>states.get(student.id)===false).length,absent:absentStudents.length,unconfirmed:students.filter(student=>!states.has(student.id)).length,absentStudents};
}
export function adjacentAttendanceDay(day:string,direction:-1|1){if(!validAttendanceDay(day))return null;const date=new Date(`${day}T00:00:00Z`);date.setUTCDate(date.getUTCDate()+direction);const result=date.toISOString().slice(0,10);return validAttendanceDay(result)?result:null;}
