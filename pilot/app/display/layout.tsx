import styles from './display.module.css';
import {type ReactNode,type CSSProperties} from 'react';
import {cookies} from 'next/headers';
import {displayCookie} from '../../lib/display';
import {pairedDisplaySettings} from '../../lib/display-state.server';
import {defaultDisplaySettings,type DisplaySettings} from '../../lib/display-settings';
import {displayNavigationItems} from '../../lib/display-navigation';
import {DisplayNavigation} from './navigation';
export default async function DisplayLayout({children}:{children:ReactNode}){
 let settings:DisplaySettings=defaultDisplaySettings;
 if(process.env.PILOT_DISPLAY_APPEARANCE_ENABLED==='true'){
  const token=(await cookies()).get(displayCookie)?.value;
  if(token){const result=await pairedDisplaySettings(token);if(!result.error&&result.data)settings=result.data as DisplaySettings;}
 }
 return <div className={styles.surface} style={{'--pilot-display-scale':settings.base_font/22,height:'100dvh',display:'flex',flexDirection:'column',overflow:'hidden',fontSize:`${settings.base_font}px`} as CSSProperties}><div style={{flex:1,minHeight:0,overflow:'hidden'}}>{children}</div><DisplayNavigation items={displayNavigationItems(process.env,settings)}/></div>;
}
