'use client';
import React from 'react';
import {HomeworkReview} from './workspace/homework/review';
import {GradesEditor} from './workspace/grades/editor';
import {emptyGrades} from '../lib/grades';
import visual from './workspace/visual.module.css';
const students=Array.from({length:9},(_,i)=>({id:`home-demo-${i+1}`,seat:i+1,name:`示範${i+1}`}));
const assignments=['國語習作 12–15頁','數學習作 20–21頁','帶美勞用品'].map((title,i)=>({id:`work-${i}`,title,contact_day:'2026-12-14',due_day:'2026-12-15'}));
export function HomeTeacherShowcase({scene}:{scene:'homework'|'grades'}){
 const document=emptyGrades();
 document.exams=Array.from({length:4},(_,i)=>({id:`exam-${i}`,name:`單元小考 ${i+1}`,range:`U${i+1}`,phase:'one' as const,weight:1,archived:false}));
 for(const exam of document.exams)document.scores[exam.id]=Object.fromEntries(students.map((s,i)=>[s.id,58+(i*5+Number(exam.id.slice(-1))*3)%42]));
 return <div className={visual.surface}>{scene==='grades'?<GradesEditor preview classId="home-fixture" termId="home-term" termName="示範學期" initial={[{id:'home-grades',name:'國語',version:1,archived:false,document}]} students={students}/>:<main style={{padding:28}}><h1>作業繳交</h1><p>2026年12月15日</p><HomeworkReview preview visual classId="home-fixture" day="2026-12-15" assignments={assignments} students={students} checks={students.slice(0,6).flatMap(s=>assignments.map(a=>({assignment_id:a.id,student_id:s.id,status:'completed' as const})))} save={async()=>({ok:false,message:'僅供畫面展示'})}/></main>}</div>;
}
