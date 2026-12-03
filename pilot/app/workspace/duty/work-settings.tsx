'use client';
import React,{useState} from 'react';
import {dutyJobIssues,nineStudentDutyTemplate,type DutyJob} from '../../../lib/duty';
import styles from './review.module.css';
export const basicDutyTemplate:DutyJob[]=[
 {id:'sweep',name:'掃地',group:'清潔',slots:2,weight:1,exclusive:false},
 {id:'mop',name:'拖地',group:'清潔',slots:2,weight:1,exclusive:false},
 {id:'board',name:'擦黑板',group:'清潔',slots:1,weight:1,exclusive:false},
 {id:'trash',name:'倒垃圾',group:'清潔',slots:1,weight:1,exclusive:false},
];
export function WorkSettings({jobs,students,onChange,onContinue}:{jobs:DutyJob[];students:number;onChange:(jobs:DutyJob[])=>void;onContinue:()=>void}){
 const [advanced,setAdvanced]=useState(false),[template,setTemplate]=useState('basic'),[replace,setReplace]=useState(false);
 const issues=dutyJobIssues(jobs,students),update=(index:number,patch:Partial<DutyJob>)=>onChange(jobs.map((job,i)=>i===index?{...job,...patch}:job));
 function apply(){onChange((template==='basic'?basicDutyTemplate:nineStudentDutyTemplate).map(job=>({...job})));setReplace(false);}
 return <section className={styles.settings}><h2>1. 設定班級工作</h2><p className={styles.description}>先列出班上需要的工作與每天人數，再安排輪值。以下設定尚未儲存，發布值日表後才生效。</p>
 <div className={styles.toolbar}><button type="button" disabled={jobs.length>=30} onClick={()=>onChange([...jobs,{id:crypto.randomUUID(),name:'',group:'清潔',slots:1,weight:1,exclusive:false}])}>＋ 新增工作</button><details><summary>使用工作範例</summary><div className={styles.examples}><label>選擇範例 <select value={template} onChange={event=>{setTemplate(event.target.value);setReplace(false);}}><option value="basic">一般教室清潔（可修改）</option><option value="nine">九人餐桶與清潔（特定班級範例）</option></select></label>{jobs.length>0&&<label><input type="checkbox" checked={replace} onChange={event=>setReplace(event.target.checked)}/>取代目前尚未發布的工作設定</label>}<button type="button" disabled={jobs.length>0&&!replace} onClick={apply}>套用範例</button></div></details><label className={styles.advanced}><input type="checkbox" checked={advanced} onChange={event=>setAdvanced(event.target.checked)}/>顯示工作負擔權重</label></div>
 {!jobs.length?<p className={styles.empty}>尚未設定工作。可自行新增，或選一份範例再修改。</p>:<div className={styles.scroll} role="region" aria-label="班級工作設定，可橫向捲動" tabIndex={0}><table className={styles.table}><thead><tr><th scope="col">工作名稱</th><th scope="col">每天人數</th><th scope="col">兼任分組</th><th scope="col">獨立負責</th>{advanced&&<th scope="col">負擔權重</th>}<th scope="col">操作</th></tr></thead><tbody>{jobs.map((job,index)=><tr key={job.id}><td><input aria-label={`工作 ${index+1} 名稱`} value={job.name} placeholder="例如：掃地、擦黑板" maxLength={60} onChange={event=>update(index,{name:event.target.value})}/></td><td><input aria-label={`工作 ${index+1} 每天人數`} type="number" min={1} max={15} value={job.slots||''} onChange={event=>update(index,{slots:Number(event.target.value)})}/></td><td><input aria-label={`工作 ${index+1} 兼任分組`} value={job.group} placeholder="例如：清潔、餐桶" maxLength={40} onChange={event=>update(index,{group:event.target.value})}/></td><td><label><input aria-label={`工作 ${index+1} 獨立負責，不兼任其他工作`} type="checkbox" checked={job.exclusive} onChange={event=>update(index,{exclusive:event.target.checked})}/>不兼任</label></td>{advanced&&<td><input aria-label={`工作 ${index+1} 負擔權重`} type="number" min={1} max={10} value={job.weight||''} onChange={event=>update(index,{weight:Number(event.target.value)})}/></td>}<td><button type="button" onClick={()=>onChange(jobs.filter((_,i)=>i!==index))} aria-label={`移除工作 ${index+1} ${job.name}`}>移除</button></td></tr>)}</tbody></table></div>}
 <p className={styles.description}>同組每天最多一項，不同組可以兼任。例如「清潔」與「餐桶」分成兩組，就能同時負責；勾選「不兼任」則當天只做這項工作。</p>{advanced&&<p className={styles.description}>權重 1～10 用來平衡累積工作負擔，不是金幣或 XP；不確定時維持 1 即可。</p>}
 {jobs.length>0&&issues.length>0&&<div role="alert" className={styles.error}><ul>{issues.map(issue=><li key={issue}>{issue}</li>)}</ul></div>}
 <div className={styles.footer}><span>{students} 位學生 · {jobs.length} 種工作</span><button type="button" className={styles.primary} disabled={issues.length>0} onClick={onContinue}>下一步：查看輪排</button></div></section>;
}
