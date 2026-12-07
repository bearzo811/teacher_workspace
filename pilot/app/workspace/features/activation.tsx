'use client';
import React,{useState} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
import {changeFeatureSelection} from './actions';
import {featureCatalog,featureDependencies,changeFeature,type FeatureId} from '../../../lib/module-catalog';
import {readDemoClassroom,saveDemoClassroom} from '../../../lib/demo-classroom';
import styles from './review.module.css';
export function FeatureActivation({feature,classId,selected,preview=false,onSaved}:{feature:FeatureId;classId:string;selected:string[];preview?:boolean;onSaved?:()=>void}){
 const router=useRouter(),row=featureCatalog.find(item=>item.id===feature)!,dependencies=featureDependencies(feature).filter(id=>!selected.includes(id)),[busy,setBusy]=useState(false),[error,setError]=useState(''),[uncertain,setUncertain]=useState(false);
 async function enable(){if(busy||uncertain)return;setBusy(true);setError('');try{if(preview){const room=readDemoClassroom();if(!room||!saveDemoClassroom({...room,modules:changeFeature(room.modules,feature,true)})){setError('無法保存，請重新整理核對。');return;}onSaved?.();}else{const result=await changeFeatureSelection(classId,feature,true,selected);if(!result.ok){setError(result.message);setUncertain(!!('uncertain' in result&&result.uncertain));return;}router.refresh();}}catch{setError('未收到結果，請重新整理核對。');setUncertain(true);}finally{setBusy(false);}}
 return <main className={styles.page}><nav><Link href={preview?'/demo/home':'/workspace/today'}>← 回到工作台</Link></nav><h1>{row.name}</h1><section className={styles.feature}><p>{row.description}</p>{dependencies.length>0&&<p className={styles.hint}>同時啟用：{dependencies.map(id=>featureCatalog.find(item=>item.id===id)!.name).join('、')}</p>}<button className={styles.primary} disabled={busy||uncertain} onClick={enable}>{busy?'儲存中…':`啟用${row.name}`}</button>{error&&<p role="alert" className={styles.error}>{error}</p>}{uncertain&&<button onClick={()=>window.location.reload()}>重新整理核對</button>}</section></main>;
}
