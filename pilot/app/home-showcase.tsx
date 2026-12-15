import React from 'react';
import {HomeTeacherShowcase} from './home-teacher-showcase';
import {ContactView,type ContactSnapshot} from './display/contact-book/view';
import {LunchView} from './display/lunch/view';
import {HomeShowcaseFrame} from './home-showcase-frame';
const students=Array.from({length:9},(_,i)=>({id:`home-demo-${i+1}`,seat:i+1,name:`示範${i+1}`}));
/** Render the real display views with synthetic fixtures only; no auth or database. */
export function HomeShowcase(){
 const works=[{id:'home-work',name:'國語習作',content:'12–15頁',due_day:'2026-12-16',contact_day:'2026-12-15'}];
 const data:ContactSnapshot={day:'2026-12-15',week:16,class_name:'示範班級',school_day:true,return_label:null,contact_exists:true,notes:'明天記得帶水壺與美勞用具。',homework_enabled:true,routines_enabled:true,students,attendance:[],routine_checks:students.slice(0,6).map(s=>({student_id:s.id,task_key:'morning_cleaning',completed:true})),return_checks:[],assigned:works,due:[{id:'previous-work',name:'數學習作',content:'20–21頁',contact_day:'2026-12-14'}],homework_checks:students.slice(0,5).map(s=>({assignment_id:'previous-work',student_id:s.id,status:'pending'}))};
 const jobs=['掃前','拖前','掃中','拖中','掃後','拖後','餐桶（二）','餐桶（四）','黑板、餐桶桌'];
 return <HomeShowcaseFrame scenes={[
 {id:'contact',group:'display',label:'看聯絡簿',caption:'虛構示範｜早自習看聯絡簿、登記作業。',content:<ContactView preview data={data} student={null}/>},
 {id:'lunch',group:'display',label:'午餐工作',caption:'虛構示範｜午餐後看工作、勾選生活任務。',content:<LunchView preview data={{day:'2026-12-15',school_day:true,duty_enabled:true,routines_enabled:true,students,jobs:students.map((s,i)=>({id:`job-${i}`,student_id:s.id,job_name:jobs[i],group:'午餐'})),checks:students.slice(0,4).flatMap(s=>[{student_id:s.id,task_key:'lunch_brushing',completed:true},{student_id:s.id,task_key:'noon_cleaning',completed:true}]),attendance:[]}}/>},
 {id:'homework',group:'teacher',label:'作業繳交',caption:'虛構示範｜檢查全班作業、查看缺交名單。',content:<HomeTeacherShowcase scene="homework"/>},
 {id:'grades',group:'teacher',label:'成績登記',caption:'虛構示範｜登記小考，自動整理平均。',content:<HomeTeacherShowcase scene="grades"/>}
 ]}/>;
}
