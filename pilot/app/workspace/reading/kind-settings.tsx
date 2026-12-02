'use client';
import React,{useActionState,useEffect} from 'react';
import {readingKinds} from '../../../lib/reading';
import {saveReadingKinds} from './review-action';
import {useRouter} from 'next/navigation';
import {Submit} from '../submit';
export function ReadingKindSettings({classId,selected,version}:{classId:string;selected:string[];version:number}){
 const [result,action,pending]=useActionState(async(_: {ok:boolean;message:string},form:FormData)=>saveReadingKinds(form),{ok:false,message:''});
 const router=useRouter();useEffect(()=>{if(result.ok)router.refresh();},[result,router]);
 return <details><summary>調整閱讀項目</summary><form action={action}><fieldset disabled={pending} style={{border:0,padding:0}}><input type="hidden" name="classId" value={classId}/><input type="hidden" name="version" value={version}/>{readingKinds.map(kind=><label key={kind.id} style={{marginRight:20}}><input type="checkbox" name="kinds" value={kind.id} defaultChecked={selected.includes(kind.id)}/>{kind.name}</label>)}<p>關閉不刪除紀錄，該項不再列入待完成或商店限制，也不能新增完成獎勵；重新開啟後沿用原紀錄。</p><Submit>儲存項目</Submit></fieldset>{result.message&&<p role={result.ok?'status':'alert'}>{result.message}</p>}</form></details>;
}
