'use client';
import React,{useState} from 'react';
import {SettingsReview} from '../../workspace/settings/review';
import type {SettingsCapabilities,SettingsClass} from '../../../lib/settings-review';
import styles from '../../workspace/settings/review.module.css';
const caps:SettingsCapabilities={modules:true,roster:true,calendar:true,displays:true,exports:true,pause:true,privacy:true,workbooks:true,readingKinds:true,rewardValues:true,routineRewards:true,homeworkRewards:true,passportRewards:true,readingRewards:true,passportOverdue:true,homeworkOverdue:true};
const classroom:SettingsClass={id:'demo-class',name:'四年甲班',enabled_modules:['homework','routines','duty','reading','rewards'],modules_configured_at:'2026-12-04'};
const students=Array.from({length:9},(_,i)=>({id:`student-${i+1}`,seat:i+1,name:`示範學生${String(i+1).padStart(2,'0')}`,deleted_at:null}));
export function SettingsDemo(){const [failure,setFailure]=useState(false),[fresh,setFresh]=useState(false),[reset,setReset]=useState(0);return <><div className={styles.preview}><strong>示範，不會儲存</strong><details><summary>測試選項</summary><label><input type="checkbox" checked={failure} onChange={event=>setFailure(event.target.checked)}/>模擬儲存失敗</label><label><input type="checkbox" checked={fresh} onChange={event=>{setFresh(event.target.checked);setReset(value=>value+1);}}/>尚未建立班級</label><button type="button" onClick={()=>setReset(value=>value+1)}>重設</button></details></div><SettingsReview key={reset} classroom={fresh?null:classroom} students={fresh?[]:students} caps={caps} preview simulateFailure={failure}/></>;}
