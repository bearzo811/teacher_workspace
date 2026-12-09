"use client";
import React,{useRef,useState} from 'react';
import {updateContactCheck,type ContactCheckInput} from './actions';
export function ContactCheckButton({input,label,preview=false}:{input:ContactCheckInput;label:string;preview?:boolean}){
 const [done,setDone]=useState(false),[pending,setPending]=useState(false),[error,setError]=useState('');
 const locked=useRef(false),request=useRef(input);
 async function submit(){
  if(preview||done||locked.current)return;
  locked.current=true;setPending(true);setError('');
  try{const result=await updateContactCheck(request.current);if(result.ok)setDone(true);else setError(result.message);}
  catch{setError('尚未確認是否成功，請再點同一項重試。');}
  finally{locked.current=false;setPending(false);}
 }
 return <div><button type="button" data-display-write="true" className="displayCheck" aria-busy={pending} aria-label={`${label}，${done?'已登記':pending?'登記中':input.kind==='homework'?'登記已交':'登記完成'}`} disabled={preview||pending||done} onClick={()=>void submit()} style={{position:'relative',fontSize:'inherit',fontFamily:'inherit',minHeight:76,width:'100%',padding:'12px 16px',textAlign:'left',lineHeight:1.4,border:'1px solid #6b829c',borderRadius:8,background:'#24364f',color:'#edf5ff',...(done?{background:'#173e32',color:'#a7f3d0'}:{})}}><span style={{visibility:pending?'hidden':'visible'}}>{done?'✓ ':''}{label}<small style={{display:'block',fontSize:'0.75em',color:done?'#a7f3d0':'#bcd4ee'}}>{input.kind==='homework'?(done?'已交，等老師檢查':'點一下繳交'):(done?'已完成':'點一下完成')}</small></span>{pending&&<span style={{position:'absolute',inset:0,display:'grid',placeItems:'center'}}>登記中…</span>}</button>{done&&<span role="status" style={{position:'absolute',width:1,height:1,overflow:'hidden',clipPath:'inset(50%)'}}>已儲存</span>}{error&&<p role="alert" style={{color:'#fda4af',margin:'6px 0',fontSize:'0.85em'}}>{error}</p>}</div>;
}
