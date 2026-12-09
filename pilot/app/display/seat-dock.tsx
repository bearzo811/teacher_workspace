'use client';
import {useEffect,useState,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
/** Keep page controls in the shared low navigation, not another content row. */
export function DisplayControlDock({children}:{children:ReactNode}){
 const [target,setTarget]=useState<HTMLElement|null>(null);
 useEffect(()=>{setTarget(document.getElementById('display-seat-dock'));},[]);
 return target?createPortal(children,target):null;
}

export const DisplaySeatDock=DisplayControlDock;
