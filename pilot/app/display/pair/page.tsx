import styles from '../display.module.css';
import {DisplayPairForm} from './form';
export const dynamic='force-dynamic';
export default function Pair(){return <main className={styles.pairPage}><div className={styles.pairCard}><h1>教室白板配對</h1><p>請老師在工作台的「電子白板設定」建立配對碼，再於這台白板輸入。配對後不需要學生登入老師帳號。</p>{process.env.PILOT_DISPLAY_PAIRING_ENABLED==='true'?<DisplayPairForm shortCode={process.env.PILOT_SHORT_PAIRING_ENABLED==='true'}/>:<p>白板配對尚未開放。</p>}</div></main>;}
