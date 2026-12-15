import React from 'react';
import {WorkspaceIcon} from './workspace-icon';
export function OpenTeacherDisplay({newTab=true,className}:{newTab?:boolean;className?:string}={}){return <form action="/display/open" method="post" target={newTab?'_blank':undefined} style={{display:'inline'}}><button className={className} type="submit">{newTab?<>開啟電子白板 <WorkspaceIcon name="external"/></>:'重新開啟電子白板'}</button></form>;}
