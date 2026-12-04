'use client';
/** Synthetic preview scenarios only; never changes a real class roster. */
export function PreviewRosterSize({value,onChange}:{value:number;onChange:(value:number)=>void}){
 return <label>學生<select value={value} onChange={event=>{const count=Number(event.target.value);if([0,9,20,35].includes(count))onChange(count);}}>{[0,9,20,35].map(count=><option key={count} value={count}>{count} 位{count===35?'（上限測試）':''}</option>)}</select></label>;
}
