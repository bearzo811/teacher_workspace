import React from 'react';
import Link from 'next/link';
import typography from '../workspace/typography.module.css';
import styles from './first-use-progress.module.css';

type Props={current:1|2|3|4;preview?:boolean;locked?:boolean;onClass?:()=>void};
export function FirstUseProgress({current,preview=false,locked=false,onClass}:Props){
 const review=preview?'/demo/start?review=1':'/first-term?review=1';
 return <ol className={`${typography.teacher} ${styles.steps}`} aria-label="首次使用進度">
  {['登入','建立班級','確認學期','開始使用'].map((label,i)=>{
   const step=i+1;
   const content=<><span className={styles.number} aria-hidden="true">{step<current?<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4 10-10"/></svg>:step}</span><span>{label}</span>{step<current&&<span className={styles.srOnly}>，已完成</span>}</>;
   const href=step===1?'/':step===2?review+'&step=class':review;
   return <li key={label} aria-current={step===current?'step':undefined} data-complete={step<current||undefined}>
    {step>=current||locked?content:step===2&&onClass?
     <button type="button" className={styles.back} aria-label={`返回${label}`} onClick={onClass}>{content}</button>:
     <Link className={styles.back} aria-label={`返回${label}`} href={href}>{content}</Link>}
   </li>;
  })}
 </ol>;
}
