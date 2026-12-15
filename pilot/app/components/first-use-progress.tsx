import React from 'react';
import typography from '../workspace/typography.module.css';
import styles from './first-use-progress.module.css';

/** Progress reflects the current route, never inferred from a marketing click. */
export function FirstUseProgress({current}:{current:1|2|3|4}){
 return <ol className={`${typography.teacher} ${styles.steps}`} aria-label="首次使用進度">{['登入','建立班級','確認學期','開始使用'].map((label,i)=>{const step=i+1;return <li key={label} aria-current={step===current?'step':undefined} data-complete={step<current||undefined}><span className={styles.number} aria-hidden="true">{step<current?<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4 10-10"/></svg>:step}</span><span>{label}</span>{step<current&&<span className={styles.srOnly}>，已完成</span>}</li>;})}</ol>;
}
