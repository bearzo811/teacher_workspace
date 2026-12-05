import Link from 'next/link';
import styles from './management.module.css';
export function DutyNavigation({current,preview=false,covers=true}:{current:'schedule'|'covers'|'makeups';preview?:boolean;covers?:boolean;makeups?:boolean}){
 const root=preview?'/demo/duty':'/workspace/duty';
 return <nav className={styles.navigation} aria-label="值日管理"><Link href={root} aria-current={current==='schedule'?'page':undefined}>班表</Link>{covers&&<Link href={`${root}/covers`} aria-current={current==='covers'?'page':undefined}>自動代班</Link>}</nav>;
}
