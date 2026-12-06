export function parseRosterNames(text:string):string[]|null{
 const rows=text.trim().split(/\r?\n/).filter(row=>row.trim());if(!rows.length||rows.length>35)return null;
 const names=rows.map(row=>{const columns=row.split('\t').map(c=>c.trim());if(columns.length===1)return columns[0];if(columns.length===2&&/^\d+$/.test(columns[0]))return columns[1];return '';});return names.every(name=>name.length>0&&name.length<=80)?names:null;
}
