'use client';
import React,{useState} from 'react';
import Link from 'next/link';
import {ShopReview} from '../../workspace/shop/review';
import styles from '../../workspace/shop/review.module.css';
import shared from '../../workspace/workspace.module.css';
const items=[{id:'song',name:'點歌一次',icon:'🎤',kind:'privilege',description:'午餐點播一首歌。',price:30,min_level:2,stock:-1,archived:false,version:1},{id:'pencil',name:'鉛筆一枝',icon:'✏️',kind:'physical',description:'',price:15,min_level:1,stock:10,archived:false,version:1},{id:'sticker',name:'貼紙',icon:'🎁',kind:'physical',description:'',price:5,min_level:1,stock:0,archived:false,version:1},{id:'old',name:'舊獎品',icon:'🎁',kind:'physical',description:'',price:10,min_level:1,stock:1,archived:true,version:2}];
export function ShopPreview(){const [failure,setFailure]=useState(false);return <div className={shared.root}><div className={styles.preview}><strong>示範，不會儲存</strong><details><summary>測試選項</summary><label><input type="checkbox" checked={failure} onChange={event=>setFailure(event.target.checked)}/>模擬儲存失敗</label></details><Link href="/demo/duty/covers">代班預覽</Link></div><main className={styles.page}><ShopReview classId="demo" items={items} opening={{is_open:false,version:0,rulesConfirmed:true}} preview simulateFailure={failure}/></main></div>;}
