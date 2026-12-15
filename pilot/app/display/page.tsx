import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import Link from 'next/link';
import {displayClient,displayCookie} from '../../lib/display';
import {pairedDisplaySettings} from '../../lib/display-state.server';
import {defaultDisplaySettings,type DisplaySettings} from '../../lib/display-settings';
import {displayNavigationItems} from '../../lib/display-navigation';
export const dynamic='force-dynamic';
export default async function Display(){
 if(process.env.PILOT_DISPLAY_PAIRING_ENABLED!=='true')redirect('/display/pair');
 const token=(await cookies()).get(displayCookie)?.value;if(!token)redirect('/display/pair');
 const result=await displayClient().rpc('get_pilot_display_context',{device_token:token});
 if(result.error||typeof result.data?.class_name!=='string')redirect('/display/pair');
 let settings:DisplaySettings=defaultDisplaySettings;
 if(process.env.PILOT_DISPLAY_APPEARANCE_ENABLED==='true'){
  const response=await pairedDisplaySettings(token);
  if(response.error)return <main style={{height:'100%',boxSizing:'border-box',padding:32,background:'#071020',color:'#eef5ff'}}><h1>電子白板設定暫時無法讀取</h1><p role="alert">請重新載入再試。</p><Link href="/display" style={{color:'#a5d8ff'}}>重新載入</Link></main>;
  if(response.data)settings=response.data as DisplaySettings;
 }
 if(Array.isArray(result.data.enabled_modules))settings={...settings,enabled_modules:result.data.enabled_modules};
 const destination=displayNavigationItems(process.env,settings)[0]?.href;
 if(destination)redirect(destination);
 return <main style={{height:'100%',boxSizing:'border-box',padding:32,background:'#071020',color:'#eef5ff'}}><h1>目前沒有開啟的電子白板分頁</h1><p>請老師在電腦的「電子白板設定」開啟需要的分頁。</p><Link href="/display" style={{color:'#a5d8ff'}}>重新載入</Link></main>;
}
