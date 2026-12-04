import {redirect} from 'next/navigation';
import {serverClient} from '../../../lib/supabase';
import {validLunchMedia} from '../../../lib/lunch-media';
import LegacyMedia from './legacy';
import {MediaReview} from './review';
import styles from './review.module.css';
export const dynamic='force-dynamic';
export default async function Media({searchParams}:{searchParams:Promise<{notice?:string;error?:string}>}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return LegacyMedia({searchParams});
 if(process.env.PILOT_LUNCH_MEDIA_ENABLED!=='true')redirect('/workspace');
 const client=await serverClient(),auth=await client.auth.getUser();if(auth.error||!auth.data.user)redirect('/login');
 const rooms=await client.from('pilot_classes').select('id'),room=rooms.data?.[0];if(!rooms.error&&!room)redirect('/workspace');
 const result=room?await client.from('pilot_lunch_media').select('video_id,title,version').eq('class_id',room.id).maybeSingle():null,current=result?.data??{video_id:null,title:'',version:0};
 if(rooms.error||result?.error||!validLunchMedia(current))return <main className={styles.page}><p role="alert">影音設定無法載入，暫不提供修改。</p></main>;
 return <MediaReview classId={room!.id} initial={current} backpack={process.env.PILOT_BACKPACK_ENABLED==='true'}/>;
}
