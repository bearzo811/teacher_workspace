import {moduleSetup} from '../../lib/module-setup';
import {featureCatalog,featureState} from '../../lib/module-catalog';
import type {ReactNode} from 'react';
import {workspaceContext} from '../../lib/workspace-context';
import {workspaceNavigation} from '../../lib/workspace-navigation';
import {WorkspaceShell} from './shell';
export default async function WorkspaceLayout({children}:{children:ReactNode}){
 if(process.env.PILOT_WORKSPACE_UI_ENABLED!=='true')return children;
 const {classroom,classError}=await workspaceContext();
 let items=workspaceNavigation(classroom?.enabled_modules??null,process.env);
 if(process.env.PILOT_PROGRESSIVE_MODULES_ENABLED==='true'&&classroom){const setup=await moduleSetup();if(!setup.error)items=items.map(item=>{const feature=featureCatalog.find(row=>row.href===item.href&&row.id!=='levels');return feature&&featureState(feature.id,classroom.enabled_modules,setup.facts)==='setting_up'?{...item,setup:true,href:`/workspace/features/setup?feature=${feature.id}`} :item;});}
 return <WorkspaceShell className={classroom?.name??(classError?'班級暫時無法載入':'目前沒有使用中的班級')} items={items} progressive={process.env.PILOT_PROGRESSIVE_MODULES_ENABLED==='true'} displayReady={process.env.PILOT_DISPLAY_PAIRING_ENABLED==='true'}>{children}</WorkspaceShell>;
}
