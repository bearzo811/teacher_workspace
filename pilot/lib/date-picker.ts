type CalendarInput=Pick<HTMLInputElement,'type'|'disabled'|'readOnly'|'focus'> & {showPicker?:()=>void};
/** Keep native validation and keyboard editing; enhance pointer activation when supported. */
export function openCalendarPicker(input:CalendarInput):boolean{
 if(!['date','month'].includes(input.type)||input.disabled||input.readOnly||typeof input.showPicker!=='function')return false;
 try{input.focus({preventScroll:true});input.showPicker();return true;}catch{return false;}
}
