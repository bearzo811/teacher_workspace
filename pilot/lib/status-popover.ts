export function statusPopoverPosition(anchor:{left:number;top:number;bottom:number},size:{width:number;height:number},viewport:{width:number;height:number}){
 const gap=6,gutter=8;
 const width=Math.max(1,Math.min(size.width,viewport.width-gutter*2));
 const height=Math.max(1,Math.min(size.height,viewport.height-gutter*2));
 const left=Math.max(gutter,Math.min(anchor.left,viewport.width-gutter-width));
 const preferred=anchor.bottom+gap+height<=viewport.height-gutter?anchor.bottom+gap:anchor.top-gap-height;
 return {left,top:Math.max(gutter,Math.min(preferred,viewport.height-gutter-height)),width,maxHeight:Math.max(1,viewport.height-gutter*2)};
}
