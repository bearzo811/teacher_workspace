import {serverClient} from '../../../lib/supabase';
import {RoutineReview} from '../routines/review';
export async function ReturnTaskPanel({classId,day,taskFilter}:{classId:string;day:string;taskFilter?:string}){
 const client=await serverClient();
 const [students,attendance,checks]=await Promise.all([
 client.from('pilot_students').select('id,seat,name').eq('class_id',classId).is('deleted_at',null).order('seat'),
 client.from('pilot_attendance').select('student_id,absent').eq('class_id',classId).eq('day',day),
 client.from('pilot_return_checks').select('student_id,task_key,completed').eq('class_id',classId).eq('day',day)]);
 if(students.error||attendance.error||checks.error)return <p role="alert">返校日任務無法完整載入，請重新整理。</p>;
 return <RoutineReview key={day} classId={classId} termId="" day={day} students={students.data??[]} records={checks.data??[]} absences={attendance.data??[]} contactReady taskFilter={taskFilter} returnDay/>;
}
