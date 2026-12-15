import LegacyDisplays from './legacy';
import Link from 'next/link';
import {hasPairedDisplay} from '../../../lib/display-pairing-ui';
import {AppearanceReview} from './appearance-review';
import styles from './review.module.css';
import {redirect} from 'next/navigation';
import {serverClient} from '../../../lib/supabase';
import {PairForm} from './pair-form';
import {revokeDisplay} from './actions';
import {defaultDisplaySettings,type DisplaySettings} from '../../../lib/display-settings';
import {Submit} from '../submit';
export const dynamic='force-dynamic';
export default async function Displays({searchParams}:{searchParams:Promise<{error?:string;notice?:string}>}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return LegacyDisplays({searchParams});
 if(process.env.PILOT_DISPLAY_PAIRING_ENABLED!=='true')redirect('/workspace');
 const params=await searchParams,client=await serverClient(),{data:{user},error}=await client.auth.getUser();if(error||!user)redirect('/login');
 const rooms=await client.from('pilot_classes').select('id,name'),room=rooms.data?.[0];if(!rooms.error&&!room)redirect('/workspace');
 const devices=room?await client.from('pilot_display_devices').select('id,name,paired_at,expires_at,revoked_at,code_expires_at,created_at').eq('class_id',room.id).order('created_at',{ascending:false}).limit(200):null;
 const appearanceReady=process.env.PILOT_DISPLAY_APPEARANCE_ENABLED==='true';
 const saved=room&&appearanceReady?await client.from('pilot_display_settings').select('base_font,visible_sections,version').eq('class_id',room.id).maybeSingle():null;
 const appearance=(saved?.data??defaultDisplaySettings) as DisplaySettings;
 return <main className={styles.page}><h1>電子白板設定</h1>{process.env.PILOT_DISPLAY_PUBLIC_FIELDS_ENABLED==='true'&&<p><Link href="/workspace/displays/public-fields">公開資訊設定</Link></p>}
 {params.error&&<p role="alert" className={styles.error}>{params.error==='open'?'未能開啟電子白板，請檢查網路或是否已達 5 台有效裝置；可先撤銷不使用的裝置再重試。':'操作失敗，請重新整理核對。'}</p>}{params.notice&&<p role="status" className={styles.notice}>{params.notice==='revoked'?'裝置授權已撤銷。':'設定已儲存。'}</p>}
 {appearanceReady&&room&&(saved?.error?<p role="alert">畫面設定無法載入，暫不提供修改。</p>:<AppearanceReview classId={room.id} initial={appearance}/>)}
 <details open={!rooms.error&&!devices?.error&&!hasPairedDisplay(devices?.data??[])} className={styles.pairing}><summary>白板配對與裝置</summary>{!rooms.error&&!devices?.error&&!hasPairedDisplay(devices?.data??[])&&<p>目前沒有已配對的白板。建立配對碼後，請在電子白板開啟<Link href="/display/pair" target="_blank" rel="noopener noreferrer">配對頁（另開分頁）</Link>輸入。</p>}<p className={styles.secondary}>每班最多 5 台教室白板；老師電腦另有 5 台名額，不佔白板名額。配對碼 10 分鐘有效，裝置授權 90 天。撤銷後立即停止使用。</p>
 {rooms.error||devices?.error?<p role="alert">裝置資料無法載入，暫不提供操作。</p>:<><PairForm classId={room!.id}/><h2>裝置紀錄</h2>{!devices?.data?.length?<p>尚無配對紀錄。</p>:<div className={styles.scroll} role="region" aria-label="白板裝置紀錄，可橫向捲動" tabIndex={0}><table className={styles.table}><thead><tr><th scope="col">名稱</th><th scope="col">狀態</th><th scope="col">操作</th></tr></thead><tbody>{devices?.data?.map(d=>{const expired=new Date(d.expires_at??d.code_expires_at).getTime()<=Date.now();return <tr key={d.id}><td>{d.name}</td><td>{d.revoked_at?'已撤銷':expired?'已到期':d.paired_at?'已配對':'等待配對'}</td><td>{!d.revoked_at&&<details className={styles.revoke}><summary>撤銷</summary><form action={revokeDisplay}><input type="hidden" name="classId" value={room!.id}/><input type="hidden" name="deviceId" value={d.id}/><label><input type="checkbox" name="confirm" value="yes" required/>確認撤銷 {d.name}</label><Submit>撤銷授權</Submit></form></details>}</td></tr>;})}</tbody></table></div>}</>}
 </details></main>;
}
