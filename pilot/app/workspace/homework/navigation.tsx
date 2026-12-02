import Link from 'next/link';
import styles from './page.module.css';
export function HomeworkNavigation({current,day}:{current:'daily'|'workbook';day:string}){
 return <nav className={styles.views} aria-label="作業檢核檢視"><Link href={`/workspace/homework?day=${day}`} aria-current={current==='daily'?'page':undefined}>當日檢核</Link><Link href={`/workspace/homework/progress?day=${day}`} aria-current={current==='workbook'?'page':undefined}>簿本總覽</Link></nav>;
}
