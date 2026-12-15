import {nextSchoolDay} from './calendar';
import type {DemoClassroom} from './demo-classroom';
/** The first-use preview follows the same class, workbook and next-school-day inputs. */
export function demoHomework(room:DemoClassroom){
 const t=room.setup?.term,term=t?{id:'demo',name:t.name,start_date:t.start,end_date:t.end,active:true}:null;
 const assignments=term?Object.entries(room.assignments??{}).flatMap(([day,items])=>{const due=nextSchoolDay(day,term,[]);return due?items.filter(item=>!item.removed).map(item=>({id:item.id,title:`${item.book} ${item.content}`,workbook:item.book,contact_day:day,due_day:due})):[];}):[];
 return {students:room.students.map((name,i)=>({id:`demo-roster-${i+1}`,seat:i+1,name})),assignments};
}
