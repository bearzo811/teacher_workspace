import {notFound} from 'next/navigation';
import {DeveloperView} from '../view';
import styles from '../style.module.css';
export default function Preview(){
 if(process.env.NODE_ENV!=='development')notFound();
 return <main className={styles.page}><header><h1>帳號與班級管理</h1></header><DeveloperView preview accounts={[{id:'00000000-0000-4000-8000-000000000001',email:'fixture@example.test',created_at:'2026-12-01T00:00:00Z',last_sign_in_at:'2026-12-07T00:00:00Z',active:true,welcome_revision:0,classes:[{id:'00000000-0000-4000-8000-000000000002',name:'虛構班級',created_at:'2026-12-01T00:00:00Z',paused_at:null,modules:['contact'],students:9,has_term:false,pending_erasure:false,reset_archive:false}]}]} events={[{id:'00000000-0000-4000-8000-000000000003',actor_id:'00000000-0000-4000-8000-000000000001',action:'reset',target_teacher:'00000000-0000-4000-8000-000000000001',class_id:'00000000-0000-4000-8000-000000000004',class_name:'虛構封存班',note:'虛構重設紀錄，僅供排版驗證。',created_at:'2026-12-06T00:00:00Z',paused_at:'2026-12-06T00:00:00Z'}]}/></main>;
}
