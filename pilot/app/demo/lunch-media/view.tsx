'use client';
import React,{useState} from 'react';
import {MediaReview} from '../../workspace/lunch-media/review';
import styles from '../../workspace/lunch-media/review.module.css';
export function MediaDemo(){const [failure,setFailure]=useState(false),[reset,setReset]=useState(0);return <><div className={styles.preview}><strong>示範，不會儲存或播放影片</strong><details><summary>測試選項</summary><label><input type="checkbox" checked={failure} onChange={event=>setFailure(event.target.checked)}/>模擬失敗</label><button type="button" onClick={()=>setReset(value=>value+1)}>重設</button></details></div><MediaReview key={reset} classId="demo" initial={{video_id:null,title:'',version:0}} backpack preview simulateFailure={failure}/></>;}
