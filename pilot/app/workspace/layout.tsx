import {moduleSetup} from '../../lib/module-setup';

import type {ReactNode} from 'react';
import {workspaceContext} from '../../lib/workspace-context';
import {workspaceNavigation,progressiveWorkspaceNavigation} from '../../lib/workspace-navigation';
import {WorkspaceShell} from './shell';
import {WorkspaceSetupFrame} from './setup-frame';
import {WorkspaceVisualContent} from './visual-content';
import contactUi from './contact-book/visual.module.css';
export default async function WorkspaceLayout({children}:{children:ReactNode}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return children;
 const {classroom,classError,client}=await workspaceContext();
 if(!classroom&&!classError)return <WorkspaceSetupFrame><WorkspaceVisualContent>{children}</WorkspaceVisualContent></WorkspaceSetupFrame>;
 let items=workspaceNavigation(classroom?.enabled_modules??null,process.env);
 if(process.env.PILOT_PROGRESSIVE_MODULES_ENABLED==='true'&&classroom){const setup=await moduleSetup();if(!setup.error)items=progressiveWorkspaceNavigation(classroom.enabled_modules,process.env,setup.facts);}
 const developer=process.env.PILOT_DEVELOPER_CONSOLE_ENABLED==='true'&&(await client.rpc('is_pilot_developer')).data===true;
 return <div className={contactUi.frame}><WorkspaceShell scope={classroom?.id} starter={classroom?.enabled_modules.every((id:string)=>id==="base"||id==="contact")} directDisplayReady={process.env.PILOT_WORKSPACE_SHORTCUTS_ENABLED==='true'} developer={developer} className={classroom?.name??(classError?'班級暫時無法載入':'目前沒有使用中的班級')} items={items} progressive={process.env.PILOT_PROGRESSIVE_MODULES_ENABLED==='true'} displayReady={process.env.PILOT_DISPLAY_PAIRING_ENABLED==='true'}><WorkspaceVisualContent>{children}</WorkspaceVisualContent></WorkspaceShell></div>;
}
