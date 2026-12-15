'use client';
import {createContext,useContext,useLayoutEffect,useMemo,useState} from 'react';
import {isSidebarTool,sidebarItems,type WorkspaceNav} from '../../../lib/workspace-navigation';

type Menu={setFocused:(value:boolean)=>void;options:WorkspaceNav[];selected:string[];toggle:(href:string)=>void;temporary:boolean};
export const GuideMenu=createContext<Menu|null>(null);
export function useGuideFocus(active:boolean){
 const setFocused=useContext(GuideMenu)?.setFocused;
 useLayoutEffect(()=>{
  if(!active||!setFocused)return;
  setFocused(true);
  return ()=>setFocused(false);
 },[active,setFocused]);
}
export function useSidebar(source:WorkspaceNav[],scope:string,starter:boolean,preview:boolean,enabled:boolean){
 const [focused,setFocused]=useState(false);
 const options=useMemo(()=>source.filter(isSidebarTool),[source]);
 const key='ftt-sidebar-tools:v1:'+scope;
 const [saved,setSaved]=useState<{key:string;values:string[]}|null>(null);
 const [temporary,setTemporary]=useState(false);
 const defaults=useMemo(()=>starter?[]:options.map(item=>item.href),[starter,options]);
 const selected=saved?.key===key?saved.values:defaults;
 useLayoutEffect(()=>{
  if(!enabled||!scope||!options.length)return;
  try{
   const store=preview?sessionStorage:localStorage;
   const value=JSON.parse(store.getItem(key)??'null');
   if(Array.isArray(value)){setSaved({key,values:value});return;}
   const favorites=JSON.parse(localStorage.getItem(preview?'pilot-demo-favorites':'pilot-workspace-favorites')??'[]');
   const values=options.map(i=>i.href).filter(h=>defaults.includes(h)||Array.isArray(favorites)&&favorites.includes(h));
   store.setItem(key,JSON.stringify(values));
   setSaved({key,values});
  }catch{setTemporary(true);}
 },[key,scope,enabled,preview,options,defaults]);
 function toggle(href:string){
  const values=selected.includes(href)?selected.filter(h=>h!==href):[...selected,href];
  setSaved({key,values});
  try{(preview?sessionStorage:localStorage).setItem(key,JSON.stringify(values));}catch{setTemporary(true);}
 }
 const items=useMemo(()=>enabled||focused?sidebarItems(source,focused,selected):source,[enabled,focused,source,selected]);
 return {items,focused,menu:{setFocused,options,selected,toggle,temporary}};
}
