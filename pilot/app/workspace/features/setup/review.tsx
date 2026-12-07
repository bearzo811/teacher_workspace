'use client';
import React,{useEffect,useState,useRef} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {featureCatalog,setupSteps,type FeatureId,type SetupFacts} from '../../../../lib/module-catalog';
import {nextContactAssignmentSetup,contactAssignmentResumeUrl,featurePreviewUrl,nextSetupKey,setupFormValues,maximumPassportWeek,withSetupContext,type SetupTerm} from '../../../../lib/feature-setup';
import {readDemoClassroom,saveDemoClassroom} from '../../../../lib/demo-classroom';
import {applyDemoSetup,demoSetupFacts} from '../../../../lib/demo-setup';
import {defaultRewardRules,rewardRuleFields} from '../../../../lib/reward-rules';
import {saveFeatureSetup} from './action';
import styles from '../review.module.css';
export function FeatureSetupReview({feature,facts,term,hasPriorTerms=false,levelsEnabled=false,preview=false,onPreviewSaved,simulateFailure=false,contactAssignmentDay}:{feature:FeatureId;facts:SetupFacts;term:SetupTerm|null;hasPriorTerms?:boolean;levelsEnabled?:boolean;preview?:boolean;onPreviewSaved?:()=>void;simulateFailure?:boolean;contactAssignmentDay?:string}){
 const [hydrated,setHydrated]=useState(false);useEffect(()=>setHydrated(true),[]);
 const router=useRouter(),row=featureCatalog.find(item=>item.id===feature)!,step=contactAssignmentDay?nextContactAssignmentSetup(facts):nextSetupKey(feature,facts),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(''),[uncertain,setUncertain]=useState(false),lock=useRef(false),maxWeek=maximumPassportWeek(term);
 const suggestedRules={...defaultRewardRules,routine_xp:levelsEnabled?defaultRewardRules.routine_xp:0};
 const resume=contactAssignmentDay?contactAssignmentResumeUrl(contactAssignmentDay,preview):null;
 const readyHref=resume??(preview?featurePreviewUrl(row.href):row.href);
 useEffect(()=>{if(!step)router.replace(readyHref);},[readyHref,step,router]);
 const home=resume??(preview?'/demo/home':'/workspace/today');
 async function save(event:React.FormEvent<HTMLFormElement>){event.preventDefault();if(lock.current||uncertain||!step)return;const form=new FormData(event.currentTarget),values=setupFormValues(step,form,maxWeek);if(!values){setError(step==='term'?'結束日不能早於開始日，學期最多 367 天。':step==='passport'?'結束週不能早於開始週，且不可超出本學期。':'請確認必填欄位。');return;}lock.current=true;setBusy(true);setError('');setMessage('');form.set('feature',feature);form.set('step',step);if(contactAssignmentDay){form.set('task','assignment');form.set('day',contactAssignmentDay);}
 try{if(preview){const room=readDemoClassroom();if(!room){setError('請先建立示範班級與名單。');return;}if((contactAssignmentDay?nextContactAssignmentSetup(demoSetupFacts(room)):nextSetupKey(feature,demoSetupFacts(room)))!==step){setError('進度已更新，請重新整理。');return;}if(simulateFailure){setError('示範儲存失敗，輸入保留。');return;}if(!saveDemoClassroom({...room,setup:applyDemoSetup(room.setup,step,values)})){setError('瀏覽器無法保留設定，請允許此分頁儲存。');return;}setMessage('已儲存');onPreviewSaved?.();}else{const result=await saveFeatureSetup(form);if(!result.ok){setError(result.message);setUncertain(!!result.uncertain);return;}setMessage('已儲存');router.refresh();}}catch{setError('未收到結果，請重新整理核對。');setUncertain(true);}finally{lock.current=false;setBusy(false);}}
 const external=step==='roster'?'/workspace/settings#roster':step==='duty'?'/workspace/duty?mode=settings':'/workspace/calendar';
 return <main className={styles.page}><nav className={styles.heading}><Link href={home}>{resume?'← 返回聯絡簿':'← 回到工作台'}</Link></nav><h1>{contactAssignmentDay?'新增作業前的設定':`${row.name}設定`}</h1>{preview&&<p className={styles.hint}>示範設定，只保留在目前分頁。</p>}{message&&<p role="status" className={styles.success}>{message}</p>}{error&&<p role="alert" className={styles.error}>{error}</p>}{uncertain&&<button onClick={()=>window.location.reload()}>重新整理核對</button>}
 {!step?<section className={styles.feature}><h2>已準備好</h2><p className={styles.hint}>之後仍可調整設定。</p><Link className={styles.primary} href={resume??(preview?featurePreviewUrl(row.href):row.href)}>{resume?'返回聯絡簿':'開始使用'}</Link></section>:<section className={styles.feature}><h2>{setupSteps[step].title}</h2>{step==='roster'||step==='duty'||step==='term'&&hasPriorTerms?<><p className={styles.hint}>{step==='duty'?'設定工作與輪替方式，再確認發布。':step==='term'?'已有學期資料，選擇要使用的學期。':'先補齊學生名單，其他設定會保留。'}</p><Link className={styles.primary} href={preview?(step==='duty'?`/demo/duty?setup=${feature}`:'/demo/home'):withSetupContext(external,feature)+(contactAssignmentDay?`&task=assignment&contactDay=${contactAssignmentDay}`:'')}>{preview?'查看設定預覽':'前往設定'}</Link></>:<form key={step} onSubmit={save} className={styles.setupForm}><fieldset disabled={busy||uncertain||!hydrated}>
 {(step==='term'||step==='workbook'||step==='passport')&&<label>{step==='term'?'學期名稱':step==='workbook'?'簿本名稱':'檢核名稱'}<input name="name" required maxLength={step==='workbook'?40:80} placeholder={step==='term'?'例如：115 學年度上學期':step==='workbook'?'例如：國習':'例如：國語護照'}/></label>}
 {step==='term'&&<div className={styles.setupFields}><label>開始日<input type="date" name="start" min="2000-01-01" max="2100-12-31" required/></label><label>結束日<input type="date" name="end" min="2000-01-01" max="2100-12-31" required/></label></div>}
 {step==='workbook'&&<label>科目<input name="subject" maxLength={40} required placeholder="例如：國語"/></label>}
 {step==='passport'&&<div className={styles.setupFields}><label>開始週<input type="number" name="first" required min={1} max={maxWeek} defaultValue={Math.min(3,maxWeek)}/></label><label>結束週<input type="number" name="last" required min={1} max={maxWeek} defaultValue={Math.min(16,maxWeek)}/></label></div>}
 {step==='rules'&&<><p className={styles.hint}>先保存建議數值，之後可以改。這一步不會開店或啟用自動發扣。</p><details><summary>查看建議數值</summary><ul>{rewardRuleFields.map(field=><li key={field.id}>{field.label}：{suggestedRules[field.id]}</li>)}</ul></details><label><input type="checkbox" name="confirm" value="yes" required/>確認保存建議數值</label></>}
 <button className={styles.primary}>{busy?'儲存中…':'儲存並繼續'}</button></fieldset></form>}</section>}
 </main>;
}
