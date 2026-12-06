import {cache} from 'react';
import {workspaceContext} from './workspace-context';
import type {SetupFacts} from './module-catalog';
/** Per-render memoization; one scoped request, never a cross-class cache. */
export const moduleSetup=cache(async()=>{
 const {client,classroom,classError}=await workspaceContext();
 const empty:SetupFacts={roster:false,term:false,workbook:false,passport:false,duty:false,rules:false};if(!classroom||classError)return {facts:empty,error:!!classError};
 const result=await client.rpc('get_pilot_module_setup',{target_class:classroom.id});
 const valid=result.data&&Object.keys(empty).every(key=>typeof result.data[key]==='boolean');
 return {facts:valid?result.data as SetupFacts:empty,error:!!result.error||!valid};
});
