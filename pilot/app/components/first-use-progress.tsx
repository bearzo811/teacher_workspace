import React from 'react';
import typography from '../workspace/typography.module.css';
import styles from './first-use-progress.module.css';

/** Progress reflects the current route, never inferred from a marketing click. */
export function FirstUseProgress({current}:{current:1|2|3}){
 return <ol className={`${typography.teacher} ${styles.steps}`} aria-label="首次使用進度">{['登入','建立班級','開始使用'].map((label,i)=>{const step=i+1;return <li key={label} aria-current={step===current?'step':undefined} data-complete={step<current||undefined}><span aria-hidden="true">{step}</span><span>{label}</span>{step<current&&<span className={styles.srOnly}>，已完成</span>}</li>;})}</ol>;
}
