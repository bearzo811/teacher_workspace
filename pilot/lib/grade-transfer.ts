import {scoreValue} from './grades';
/** Paste is atomic: no clipping, shifted rows, header guessing or partial writes. */
export function parseGradePaste(text:string,rows:number,columns:number):{ok:true;cells:(number|null)[][]}|{ok:false;message:string}{
 if(text.length>50000)return {ok:false,message:'貼上的資料太多，請分批處理。'};
 const lines=text.replace(/\r\n?/g,'\n').replace(/\n+$/,'').split('\n');
 const grid=lines.map(line=>line.split('\t'));
 if(grid.length>rows||grid.some(row=>row.length>columns))return {ok:false,message:'資料超出剩餘學生或可輸入欄位，請縮小貼上範圍。'};
 if(!grid.length||grid.some(row=>row.length!==grid[0].length))return {ok:false,message:'請貼上整齊的分數範圍，不含姓名與表頭。'};
 const cells=grid.map(row=>row.map(scoreValue));
 if(cells.some(row=>row.some(n=>n===undefined)))return {ok:false,message:'分數須為0–100、最多兩位小數；整批尚未貼入。'};
 return {ok:true,cells:cells as (number|null)[][]};
}
export function gradeCSV(rows:readonly (readonly (string|number|null)[])[]){
 return '\ufeff'+rows.map(row=>row.map(cell=>{let text=cell===null?'':String(cell);if(typeof cell==='string'&&/^[\s]*[=+\-@]/.test(text))text="'"+text;return '"'+text.replace(/"/g,'""')+'"';}).join(',')).join('\r\n');
}
