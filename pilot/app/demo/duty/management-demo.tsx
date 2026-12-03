'use client';
import React,{useState} from 'react';
import {CoverReviewList} from '../../workspace/duty/covers/review';
import {MakeupReviewList} from '../../workspace/duty/makeups/review';
import {DutyNavigation} from '../../workspace/duty/navigation';
import type {CoverReview,MakeupReview} from '../../../lib/duty-reviews';
import styles from '../../workspace/duty/management.module.css';
import shared from '../../workspace/workspace.module.css';
const initialCovers:CoverReview[]=[{id:'auto',version:1,day:'2026-12-04',status:'claimed',helper:'示範學生01',absent:'示範學生03',coins:0,jobs:['擦黑板'],source:'repayment'},{id:'volunteer',version:1,day:'2026-12-04',status:'claimed',helper:'示範學生04',absent:'示範學生02',coins:3,jobs:['掃地'],source:'volunteer'}];
const initialMakeups:MakeupReview[]=[{id:'owed',version:1,status:'pending',source_day:'2026-12-01',student_name:'示範學生01',helper_name:'示範學生02',helper_student_id:'s2',absent_student_id:'s1',job_name:'掃地',job_id:'sweep',weight:1,scheduled_day:null,schedule_current:false,note:'',auto_day:'2026-12-04'}];
export function DutyManagementDemo({view}:{view:'covers'|'makeups'}){
 const [covers,setCovers]=useState(initialCovers),[makeups,setMakeups]=useState(initialMakeups),[failure,setFailure]=useState(false),[message,setMessage]=useState('');
 function complete(){let coins=0,repaid=0;setCovers(covers.map(record=>{if(record.status!=='claimed')return record;if(record.source==='repayment')repaid++;else coins+=record.coins;return {...record,status:'approved',version:record.version+1};}));setMakeups(makeups.map(record=>record.id==='owed'&&repaid?{...record,status:'completed',auto_day:null,version:record.version+1}:record));setMessage(`示範結算：抵 ${repaid} 項工作，發 ${coins} 金幣。`);}
 return <div className={shared.root}><div className={styles.preview}><strong>示範，不會儲存</strong><details><summary>測試選項</summary><label><input type="checkbox" checked={failure} onChange={event=>setFailure(event.target.checked)}/>模擬儲存失敗</label><button type="button" onClick={()=>{setCovers(initialCovers);setMakeups(initialMakeups);setMessage('');}}>重設</button></details></div><main className={styles.page}><h1>{view==='covers'?'代班確認':'補值日'}</h1><DutyNavigation current={view} preview/><div className={styles.toolbar}><button type="button" disabled={!covers.some(record=>record.status==='claimed')} onClick={complete}>模擬中午打掃完成</button><span>欠工作先補，沒欠才自願。</span></div><p role="status" className={styles.notice}>{message}</p>{view==='covers'?<CoverReviewList classId="demo" records={covers} automatic preview simulateFailure={failure} onSaved={record=>setCovers(old=>old.map(item=>item.id===record.id?record:item))}/>:<MakeupReviewList classId="demo" records={makeups} slots={[]} today="2026-12-04" automatic preview simulateFailure={failure}/>}</main></div>;
}
