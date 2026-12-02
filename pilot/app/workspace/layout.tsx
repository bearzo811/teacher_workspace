import type {ReactNode} from 'react';
import {workspaceContext} from '../../lib/workspace-context';
import {workspaceNavigation} from '../../lib/workspace-navigation';
import {WorkspaceShell} from './shell';
export default async function WorkspaceLayout({children}:{children:ReactNode}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return children;
 const {classroom,classError}=await workspaceContext();
 const items=workspaceNavigation(classroom?.enabled_modules??null,process.env);
 return <WorkspaceShell className={classroom?.name??(classError?'班級暫時無法載入':'目前沒有使用中的班級')} items={items} displayReady={process.env.PILOT_DISPLAY_PAIRING_ENABLED==='true'}>{children}</WorkspaceShell>;
}
