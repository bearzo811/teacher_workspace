import ui from '../../workspace/contact-book/visual.module.css';
import {ContactCollectionList} from '../../workspace/contact-book/collection-view';
export default function Page(){return <main className={ui.visual} style={{boxSizing:'border-box',maxWidth:680,margin:'auto',padding:16}}><p>虛構資料預覽，不寫入班級紀錄。</p><h1>聯絡簿收件</h1><ContactCollectionList preview room="00000000-0000-4000-8000-000000000001" day="2026-12-11" due="2026-12-14" items={[]}/></main>;}
