/** Navigation-only guidance. Completion is never inferred from clicking a tutorial. */
export function welcomeStorageKey(classId:string,preview=false,revision=0){return `teacher-workspace:welcome:v1:${preview?'demo:':''}${classId}${revision>0?`:revision:${revision}`:''}`;}
export function welcomeActions({preview=false,contactEnabled=true,progressive=true,displayReady=true}:{preview?:boolean;contactEnabled?:boolean;progressive?:boolean;displayReady?:boolean}={}){
 const base=preview?'/demo':'/workspace';
 return {contact:contactEnabled?`${base}/${preview?'contact-basic':'contact-book'}`:progressive?`${base}/features/setup?feature=contact`:`${base}/settings`,settings:`${base}/settings`,display:displayReady?`${base}/${preview?'display-settings':'displays'}`:null,guide:'/guide'};
}
