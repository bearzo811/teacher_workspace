import Link from 'next/link';import {OpenTeacherDisplay} from '../open-display';import styles from '../displays/review.module.css';
export default async function DisplayAccess({searchParams}:{searchParams:Promise<{error?:string}>}){
 const reason=(await searchParams).error;
 const message=reason==='capacity'?'老師電腦的 5 台名額已滿。請撤銷不再使用的老師電腦，再重新開啟。':reason==='history'?'裝置歷史紀錄已達上限，請聯絡管理者協助處理。':reason==='class'?'目前無法確認使用中的班級，請回工作台核對登入與班級。':'連線暫時失敗，請再試一次。';
 return <main className={styles.page}><h1>暫時無法開啟電子白板</h1><p role="alert" className={styles.error}>{message}</p><div><OpenTeacherDisplay newTab={false} className={styles.primary}/></div><p><Link href="/workspace/today">回工作台</Link>{(reason==='capacity'||reason==='history')&&<> · <Link href="/workspace/displays">管理裝置</Link></>}</p></main>;
}
