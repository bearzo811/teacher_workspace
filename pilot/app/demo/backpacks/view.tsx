'use client';
import React,{useState} from 'react';
import {BackpackReview} from '../../workspace/backpacks/review';
import type {BackpackReward} from '../../../lib/backpack-review';
import styles from '../../workspace/backpacks/review.module.css';
const students=[{id:'s1',seat:1,name:'示範學生01'},{id:'s2',seat:2,name:'示範學生02'},{id:'s3',seat:3,name:'示範長姓名學生03'},{id:'removed',seat:4,name:'示範學生04',deleted_at:'2026-12-01'}];
const items=[{id:'song',name:'點歌一次',icon:'🎤'},{id:'pencil',name:'鉛筆一枝',icon:'✏️'}];
const base:BackpackReward={id:'reward-01',student_id:'s1',item_name:'點歌一次',item_icon:'🎤',description:'午餐點歌',source:'purchase',price_paid:30,status:'requested',version:1,created_at:'2026-12-01T00:00:00Z'};
const records:BackpackReward[]=[base,{...base,id:'reward-02',student_id:'s2',source:'gift'},{...base,id:'reward-03',status:'available'},{...base,id:'reward-04',student_id:'s3',status:'available',source:'gift'},{...base,id:'reward-05',status:'redeemed'},{...base,id:'reward-06',status:'revoked'},{...base,id:'reward-07',student_id:'removed'}];
export function BackpackDemo(){const [failure,setFailure]=useState(false),[reset,setReset]=useState(0);return <><div className={styles.preview}><strong>示範，不會儲存</strong><details><summary>測試選項</summary><label><input type="checkbox" checked={failure} onChange={event=>setFailure(event.target.checked)}/>模擬儲存失敗</label><button type="button" onClick={()=>setReset(value=>value+1)}>重設</button></details></div><BackpackReview key={reset} classId="demo" students={students} items={items} records={records} counts={{requested:3,available:2,history:2}} total={3} purchased preview simulateFailure={failure}/></>;}
