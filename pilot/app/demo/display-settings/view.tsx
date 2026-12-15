'use client';
import React,{useState} from 'react';
import {AppearanceReview} from '../../workspace/displays/appearance-review';
import {defaultDisplaySettings} from '../../../lib/display-settings';
import styles from '../../workspace/displays/review.module.css';
export function DisplaySettingsDemo(){const [failure,setFailure]=useState(false),[reset,setReset]=useState(0);return <><div className={styles.preview}><strong>示範，不會儲存</strong><details><summary>測試選項</summary><label><input type="checkbox" checked={failure} onChange={event=>setFailure(event.target.checked)}/>模擬失敗</label><button type="button" onClick={()=>setReset(value=>value+1)}>重設</button></details></div><main className={styles.page}><h1>電子白板設定</h1><AppearanceReview key={reset} classId="demo" initial={defaultDisplaySettings} preview simulateFailure={failure}/></main></>;}
