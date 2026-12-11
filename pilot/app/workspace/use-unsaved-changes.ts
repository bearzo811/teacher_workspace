'use client';
import {useEffect} from 'react';
/** Protect reversible settings from losing an unsaved draft during link navigation. */
export function useUnsavedChanges(dirty:boolean,busy=false){useEffect(()=>{const unload=(e:BeforeUnloadEvent)=>{if(dirty||busy){e.preventDefault();e.returnValue='';}};const click=(e:MouseEvent)=>{if(!(e.target instanceof Element)||!e.target.closest('a[href]')||(!dirty&&!busy))return;if(busy||!window.confirm('還有未儲存的設定，要離開嗎？')){e.preventDefault();e.stopPropagation();}};window.addEventListener('beforeunload',unload);document.addEventListener('click',click,true);return()=>{window.removeEventListener('beforeunload',unload);document.removeEventListener('click',click,true);};},[dirty,busy]);}
