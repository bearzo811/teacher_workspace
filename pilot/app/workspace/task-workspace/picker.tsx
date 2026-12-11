'use client';
import React from 'react';import {useRouter} from 'next/navigation';
export function TaskPicker({path,items,selected,day}:{path:string;items:{id:string;name:string}[];selected:string;day?:string}){const router=useRouter();return <label>項目<select value={selected} onChange={e=>{const q=new URLSearchParams({item:e.target.value});if(day)q.set('day',day);router.push(path+'?'+q.toString());}}><option value="" disabled>選擇項目</option>{items.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>;}
