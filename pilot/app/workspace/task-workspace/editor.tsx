'use client';
import React from 'react';import {useRouter} from 'next/navigation';import {CustomTasksEditor} from '../checklists/view';
export function TaskEditor({path,...props}:React.ComponentProps<typeof CustomTasksEditor>&{path:string}){const router=useRouter();return <CustomTasksEditor {...props} onSaved={(id,day)=>{router.replace(path+'?'+new URLSearchParams({item:'task:'+id,day}));router.refresh();}} onCreated={id=>router.replace(path+'?item=task:'+id)}/>;}
