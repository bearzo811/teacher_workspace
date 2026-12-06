'use client';
import {useEffect} from 'react';
import {openCalendarPicker} from '../../lib/date-picker';
/** One listener also covers forms opened later, without replacing their change handlers. */
export function DatePickerBehavior(){
 useEffect(()=>{
  function click(event:MouseEvent){
   const input=event.target;
   if(event.defaultPrevented||event.button!==0||!(input instanceof HTMLInputElement)||input.matches(':disabled'))return;
   // Suppress segmented-text selection only after the native calendar has opened.
   if(openCalendarPicker(input))event.preventDefault();
  }
  document.addEventListener('click',click,true);
  return()=>document.removeEventListener('click',click,true);
 },[]);
 return null;
}
