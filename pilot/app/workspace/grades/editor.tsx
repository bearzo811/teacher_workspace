'use client';
import React, { useEffect, useState, useRef, useCallback, useId } from 'react';
import { MatrixScroll } from '../homework/matrix-scroll';
import { saveGradebook } from './actions';
import { emptyGrades, scoreValue, mean, median, phaseGrades, semesterGrade, gradeRank, acknowledgeGradeSave, gradeText, phaseNames, gradeComponents, activeGradeComponents, componentProblem, lowGrade, type GradeBook, type GradeDocument, type GradeStudent, type Phase } from '../../../lib/grades';
import styles from './grades.module.css';
import {parseGradePaste,gradeCSV} from '../../../lib/grade-transfer';
function Score({ value, draft, label, onChange, onPaste, disabled }: {
    value: number | undefined;
    draft?: string;
    onPaste?: (text:string)=>void;
    label: string;
    onChange: (value: string) => void;
    disabled: boolean;
}) {
    const warningId=useId();
    const text = draft ?? (value === undefined ? '' : String(value)), parsed=scoreValue(text), invalid = parsed === undefined;
    return <><input className={lowGrade(parsed)?styles.lowScore:undefined} aria-describedby={lowGrade(parsed)?warningId:undefined} title={lowGrade(parsed)?'未滿60分':undefined} aria-label={label} aria-invalid={invalid || undefined} disabled={disabled} type="text" inputMode="decimal" maxLength={6} value={text} onPaste={e=>{const text=e.clipboardData.getData('text/plain');if(onPaste&&/[\t\n\r]/.test(text)){e.preventDefault();onPaste(text);}}} onChange={e => onChange(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') {
        e.preventDefault();
        const cell = e.currentTarget.closest('td'), row = cell?.parentElement, next = row?.nextElementSibling;
        const input = next?.children[cell!.cellIndex]?.querySelector('input');
        if (input instanceof HTMLInputElement)
            input.focus();
    } }}/>{lowGrade(parsed)&&<span id={warningId} className={styles.srOnly}>未滿60分</span>}</>;
}
function GradeValue({value}:{value:number|null|undefined}){return <span className={lowGrade(value)?styles.lowScore:undefined} title={lowGrade(value)?'未滿60分':undefined} aria-label={lowGrade(value)?`${gradeText(value)}分，未滿60分`:undefined}>{gradeText(value)}</span>;}
export function GradesEditor({ classId, termId, termName, students, initial, preview = false }: {
    classId: string;
    termId: string;
    termName: string;
    students: GradeStudent[];
    initial: GradeBook[];
    preview?: boolean;
}) {
    const [books, setBooks] = useState(initial), [selected, setSelected] = useState(initial.find(b => !b.archived)?.id ?? ''), [mode, setMode] = useState<'quiz' | 'summary' | 'semester'>('quiz'), [phase, setPhase] = useState<Phase>('one'), [dirty, setDirty] = useState(false), [pending, setPending] = useState(false), [message, setMessage] = useState(''), [error, setError] = useState(false), [invalid, setInvalid] = useState<Record<string, boolean>>({}), [newName, setNewName] = useState(''), [drafts, setDrafts] = useState<Record<string, string>>({});
    const [addingSubject,setAddingSubject]=useState(false),[examEditor,setExamEditor]=useState(false),[editingExam,setEditingExam]=useState('');
    const [working,setWorking]=useState(false);
    const saveLock=useRef(false),editRevision=useRef(0);
    const createId = useRef<string | null>(null);
    const book = books.find(b => b.id === selected), doc = book?.document;
    const components=doc?gradeComponents(doc):[],active=doc?activeGradeComponents(doc):[],badComponents=!!doc&&componentProblem(doc);
    const columns=[...active.filter(c=>c.kind!=='quiz'),...active.filter(c=>c.kind==='quiz')];
    useEffect(() => { function leave(e: BeforeUnloadEvent) { if (dirty) {
        e.preventDefault();
        e.returnValue = '';
    } } window.addEventListener('beforeunload', leave); return () => window.removeEventListener('beforeunload', leave); }, [dirty]);
    // Explicitly guard same-app navigation as well as reload/closing.
    useEffect(() => { function guard(e: MouseEvent) { if (!dirty || !(e.target instanceof Element))
        return; const a = e.target.closest('a[href]'); if (a && !a.getAttribute('href')?.startsWith('#') && !window.confirm('還有未儲存的成績，確定離開？')) {
        e.preventDefault();
        e.stopPropagation();
    } } document.addEventListener('click', guard, true); return () => document.removeEventListener('click', guard, true); }, [dirty]);
    function edit(change: (next: GradeDocument) => void) { if (!book || working)
        return; const next = structuredClone(book.document); change(next); setBooks(old => old.map(b => b.id === book.id ? { ...b, document: next } : b)); editRevision.current++;setDirty(true);setError(false); setMessage(''); }
    function number(key: string, raw: string, change: (next: GradeDocument, n: number | null) => void) { editRevision.current++;const n = scoreValue(raw); setDrafts(old => ({ ...old, [key]: raw })); setInvalid(old => ({ ...old, [key]: n === undefined })); setDirty(true);setError(false); setMessage(''); if (n !== undefined)
        edit(d => change(d, n)); }
    const persist=useCallback(async(next:GradeBook,automatic=false)=>{
        if(saveLock.current)return false;
        saveLock.current=true;const revision=editRevision.current;
        setPending(true);setWorking(!automatic);setError(false);setMessage('儲存中…');
        let deadline:ReturnType<typeof setTimeout>|undefined;
        try{
            const result=preview?{ok:true as const,version:next.version+1}:await Promise.race([saveGradebook({classId,termId,...next}),new Promise<never>((_,reject)=>{deadline=setTimeout(()=>reject(new Error('Save outcome unknown')),20000);})]);
            if(!result.ok){setError(true);setMessage(result.message);return false;}
            const newer=editRevision.current!==revision;
            setBooks(old=>old.some(b=>b.id===next.id)?old.map(b=>b.id===next.id?acknowledgeGradeSave(b,next,result.version,newer):b):[...old,{...next,version:result.version}]);
            if(!automatic)setSelected(next.archived?'':next.id);
            setDirty(newer);
            if(!newer){setInvalid({});setDrafts({});}
            setMessage(newer?'等待自動儲存…':preview?'預覽已更新':'已自動儲存');
            if(!automatic){setNewName('');setAddingSubject(false);createId.current=null;}
            return true;
        }catch{setError(true);setMessage('儲存結果未確認，輸入仍保留，請重試。');return false;}
        finally{clearTimeout(deadline);saveLock.current=false;setPending(false);setWorking(false);}
    },[classId,termId,preview]);
    function choose(id: string) { if (dirty||saveLock.current) {
        setMessage('目前修改尚未完成自動儲存，請稍候；若有紅字請先修正。');
        return;
    } setSelected(id);setExamEditor(false);setEditingExam(''); setInvalid({}); setDrafts({}); setMessage(''); }
    function addExam(){if(!doc||working)return;const id=crypto.randomUUID();edit(d=>{d.exams.push({id,name:`小考${d.exams.length+1}`,range:'',phase,weight:1,archived:false});});setEditingExam(id);setExamEditor(true);}
    function pasteScores(text:string,studentId:string,columnId:string){if(!doc)return;const row=students.findIndex(s=>s.id===studentId),fields=mode==='quiz'?doc.exams.filter(e=>!e.archived&&e.phase===phase).map(e=>e.id):active.filter(c=>c.kind!=='quiz').map(c=>c.id),col=fields.indexOf(columnId);const result=parseGradePaste(text,students.length-row,fields.length-col);if(!result.ok){setError(true);setMessage(result.message);return;}const nextDrafts:Record<string,string>={},nextInvalid:Record<string,boolean>={};edit(d=>{result.cells.forEach((line,r)=>line.forEach((value,c)=>{const sid=students[row+r].id,id=fields[col+c],key=mode==='quiz'?`${id}:${sid}`:`${phase}:${id}:${sid}`;nextDrafts[key]=value===null?'':String(value);nextInvalid[key]=false;if(mode==='quiz'){d.scores[id]??={};if(value===null)delete d.scores[id][sid];else d.scores[id][sid]=value;}else{d.marks[sid]??={};d.marks[sid][phase]??={};if(value===null)delete d.marks[sid][phase]![id];else d.marks[sid][phase]![id]=value;}}));});setDrafts(old=>({...old,...nextDrafts}));setInvalid(old=>({...old,...nextInvalid}));}
    function downloadGrades(){if(!doc||!book)return;const quizzes=doc.exams.filter(e=>!e.archived&&e.phase===phase);const header=['座號','姓名',...(mode==='quiz'?[...quizzes.map(e=>e.name),'小考平均']:mode==='semester'?['定期一成績','定期二成績','學期成績','排名']:[...columns.map(c=>c.name),'平時平均',phaseNames[phase]+'成績','排名'])];const numeric=(n:number|null|undefined)=>n==null?null:Number(n.toFixed(2));const rows=students.map(s=>{const totals=phaseGrades(doc,s.id,phase);return [s.seat,s.name,...(mode==='quiz'?[...quizzes.map(e=>numeric(doc.scores[e.id]?.[s.id])),numeric(totals.quiz)]:mode==='semester'?[numeric(phaseGrades(doc,s.id,'one').total),numeric(phaseGrades(doc,s.id,'two').total),numeric(semesterGrade(doc,s.id)),gradeRank(semesterRanks,s.id)]:[...columns.map(c=>numeric(c.kind==='quiz'?totals.quiz:doc.marks[s.id]?.[phase]?.[c.id])),numeric(totals.regular),numeric(totals.total),gradeRank(phaseRanks,s.id)])];});const url=URL.createObjectURL(new Blob([gradeCSV([header,...rows])],{type:'text/csv;charset=utf-8;'}));const a=document.createElement('a');a.href=url;a.download=`${book.name.replace(/[\\/:*?"<>|]/g,'_')}_${mode==='semester'?'總學期':phaseNames[phase]}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
    const badExams = doc?.exams.some(e => !e.name.trim() || !Number.isFinite(e.weight) || e.weight <= 0 || e.weight > 100);
    const exams = doc?.exams.filter(e => !e.archived && e.phase === phase) ?? [], bad = Object.entries(invalid).some(([key, value]) => value && !doc?.exams.some(e => e.archived && key.startsWith(e.id + ':')) && !components.some(c=>c.archived&&key.includes(`:${c.id}:`))), badWeights = !!doc&&((['one','two'] as const).some(p=>components.some(c=>!Number.isFinite(doc.weights[p][c.id])||doc.weights[p][c.id]<0||doc.weights[p][c.id]>100)||Math.abs(components.reduce((n,c)=>n+doc.weights[p][c.id],0)-100)>0.000001)||Object.values(doc.weights.semester).some(n=>!Number.isFinite(n)||n<0||n>100)||Math.abs(doc.weights.semester.one+doc.weights.semester.two-100)>0.000001);
    function addComponent(){if(components.length>=20)return;const id=crypto.randomUUID();let n=1;while(components.some(c=>c.name===`項目${n}`))n++;edit(d=>{d.components=structuredClone(gradeComponents(d));d.components.push({id,name:`項目${n}`,kind:'manual',archived:false});d.weights.one[id]=0;d.weights.two[id]=0;});}
    function changeComponent(id:string,change:(c:NonNullable<GradeDocument['components']>[number])=>void){edit(d=>{d.components=structuredClone(gradeComponents(d));change(d.components.find(c=>c.id===id)!);});}
    function removeComponent(id:string){const c=components.find(c=>c.id===id);if(!c||active.length<=1||!window.confirm(`移除「${c.name}」？不再計入成績，原分數保留，可復原。`))return;edit(d=>{d.components=structuredClone(gradeComponents(d));const removed=d.components.find(c=>c.id===id)!;removed.archived=true;removed.name=removed.name.trim()||'未命名項目';d.weights.one[id]=0;d.weights.two[id]=0;});}
    useEffect(()=>{
        if(!book||!dirty||pending||error||bad||badWeights||badExams||badComponents||!book.name.trim())return;
        const timer=setTimeout(()=>void persist(book,true),700);
        return()=>clearTimeout(timer);
    },[book,dirty,pending,error,bad,badWeights,badExams,badComponents,persist]);
    const phaseRanks=students.map(s=>({id:s.id,score:doc?phaseGrades(doc,s.id,phase).total:null}));
    const semesterRanks=students.map(s=>({id:s.id,score:doc?semesterGrade(doc,s.id):null}));
    return <main className={styles.page}><header className={styles.header}><div><h1>成績登記</h1><span>{termName}</span></div><div className={styles.save}>{book&&<button type="button" disabled={bad||!!badWeights||badComponents} onClick={downloadGrades}>匯出 CSV</button>}<span role={error ? 'alert' : 'status'}>{message || (dirty?(bad||badWeights||badExams||badComponents?'請先修正下方欄位':'等待自動儲存…'):'變更會自動儲存')}</span>{book&&error&&<button disabled={pending||bad||!!badWeights||!!badExams||badComponents} onClick={()=>void persist(book,true)}>重試儲存</button>}</div></header>
 <div className={styles.tools}><label>科目<select aria-label="科目" disabled={working} value={selected} onChange={e=>choose(e.target.value)}><option value="">選擇科目</option>{books.filter(b=>!b.archived).map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label><button type="button" aria-expanded={addingSubject} onClick={()=>setAddingSubject(v=>!v)}>＋ 新增科目</button>{book&&mode!=='semester'&&<label>階段<select aria-label="階段" value={phase} onChange={e=>{setPhase(e.target.value as Phase);setExamEditor(false);}}><option value="one">定期一</option><option value="two">定期二</option></select></label>}</div>
 {addingSubject&&<form className={styles.subjectForm} onSubmit={e=>{e.preventDefault();if(dirty||saveLock.current){setMessage('請等待目前科目自動儲存完成。');return;}void persist({id:(createId.current??=crypto.randomUUID()),name:newName.trim(),version:0,archived:false,document:emptyGrades()});}}><label>科目名稱<input maxLength={40} required value={newName} disabled={working} onChange={e=>setNewName(e.target.value)} placeholder="例如：國語"/></label><button className={styles.primary} disabled={pending||dirty||!newName.trim()}>建立科目</button><button type="button" onClick={()=>setAddingSubject(false)}>取消</button></form>}

 {!book ? <p>選擇或新增科目，開始登記成績。</p> : <>
 <nav className={styles.tabs} aria-label="成績頁面"><button aria-pressed={mode==='quiz'} onClick={()=>setMode('quiz')}>小考登記</button><button aria-pressed={mode==='summary'} onClick={()=>setMode('summary')}>定期成績</button><button aria-pressed={mode==='semester'} onClick={()=>setMode('semester')}>總學期</button>{mode==='quiz'&&<div className={styles.tabActions}>{doc!.exams.length>0&&<button type="button" disabled={working} onClick={()=>{setExamEditor(v=>!v);setEditingExam(exams[0]?.id??doc!.exams[0]?.id??'');}} aria-expanded={examEditor}>編輯考卷</button>}{exams.length>0&&<button type="button" className={styles.primary} disabled={working||doc!.exams.length>=100} onClick={addExam}>＋ 新增考卷</button>}</div>}</nav>
 {book&&!book.name.trim()&&<p role="alert">請填寫科目名稱。</p>}{badComponents&&<p role="alert">請填寫不重複的項目名稱（最多40字），並至少保留一項。</p>}{badExams && <p role="alert">每張考卷需要名稱，權重須介於0.01到100。</p>}{bad && <p role="alert">分數請填0–100，最多兩位小數；空白代表未登記。</p>}{badWeights && <p role="alert">每個階段及學期的比重合計須為100%，才能儲存。</p>}
 {mode==='quiz'&&<>

 {examEditor&&<section className={styles.examPanel} aria-label="考卷設定"><header><h2>考卷設定</h2><button type="button" onClick={()=>setExamEditor(false)}>收起</button></header><label className={styles.examChoice}>選擇考卷<select aria-label="編輯哪張考卷" value={editingExam||doc!.exams[0]?.id||''} onChange={e=>setEditingExam(e.target.value)}>{doc!.exams.map(e=><option key={e.id} value={e.id}>{e.name}{e.archived?'（已移除）':''}</option>)}</select></label>{(()=>{const e=doc!.exams.find(e=>e.id===editingExam)||doc!.exams[0];return e&&<div className={styles.examFields}><label>考卷名稱<input aria-label="考卷名稱" maxLength={80} disabled={working||e.archived} value={e.name} onChange={v=>edit(d=>{d.exams.find(x=>x.id===e.id)!.name=v.target.value;})}/></label><label>範圍<input aria-label="考卷範圍" maxLength={120} disabled={working||e.archived} value={e.range} placeholder="例如：U1–3" onChange={v=>edit(d=>{d.exams.find(x=>x.id===e.id)!.range=v.target.value;})}/></label><label>階段<select aria-label="考卷階段" disabled={working||e.archived} value={e.phase} onChange={v=>edit(d=>{d.exams.find(x=>x.id===e.id)!.phase=v.target.value as Phase;})}><option value="one">定期一</option><option value="two">定期二</option></select></label><label>小考權重<input aria-label="小考權重" type="number" min="0.01" max="100" step="0.01" disabled={working||e.archived} value={e.weight} onChange={v=>edit(d=>{d.exams.find(x=>x.id===e.id)!.weight=Number(v.target.value);})}/></label><button type="button" disabled={working} onClick={()=>{if(!e.archived&&!window.confirm('移除此考卷後，不再列入平均；成績保留，可復原。'))return;edit(d=>{const row=d.exams.find(x=>x.id===e.id)!;row.archived=!row.archived;});}}>{e.archived?'復原考卷':'移除考卷'}</button></div>})()}</section>}
 </>}
 {(mode==='summary'||mode==='semester')&&<details className={styles.examSetup}><summary>成績比重<span className={styles.disclosureHint}>展開／收合</span></summary><div className={styles.weights}><fieldset className={styles.componentSetup}><legend>定期一、定期二共用</legend><div className={styles.componentHead}><span>項目</span><span>比重</span></div>{active.map(c=><div className={styles.componentRow} key={c.id}><label><span className={styles.srOnly}>項目名稱</span><input aria-label={`${c.name}項目名稱`} maxLength={40} disabled={working} value={c.name} onChange={e=>changeComponent(c.id,row=>{row.name=e.target.value;})}/></label><label><span className={styles.srOnly}>{c.name}比重</span><input type="number" aria-label={`共用${c.name}比重`} min="0" max="100" step="0.01" disabled={working} value={doc!.weights.one[c.id]} onChange={e=>edit(d=>{d.weights.one[c.id]=Number(e.target.value);d.weights.two={...d.weights.one};})}/></label><span>%</span><button type="button" aria-label={`移除${c.name}`} disabled={working||active.length<=1} onClick={()=>removeComponent(c.id)}>移除</button>{c.kind==='quiz'&&<small>自動帶入小考平均</small>}</div>)}<div className={styles.componentBottom}><button type="button" disabled={working||components.length>=20} onClick={addComponent}>＋ 新增項目</button><span role={badWeights?'status':undefined}>合計 {active.reduce((n,c)=>n+doc!.weights.one[c.id],0)}%</span></div>{components.some(c=>c.archived)&&<details><summary>已移除項目</summary>{components.filter(c=>c.archived).map(c=><div className={styles.removedComponent} key={c.id}><span>{c.name}</span><button type="button" disabled={working} onClick={()=>changeComponent(c.id,row=>{row.archived=false;})}>復原</button></div>)}</details>}</fieldset><fieldset><legend>學期成績</legend>{(['one','two'] as const).map(p=><label key={p}><span>{phaseNames[p]}</span><input type="number" aria-label={`學期${phaseNames[p]}比重`} min="0" max="100" step="0.01" disabled={working} value={doc!.weights.semester[p]} onChange={e=>edit(d=>{d.weights.semester[p]=Number(e.target.value);})}/><span>%</span></label>)}</fieldset></div></details>}

 {mode==='quiz'&&!exams.length?<section className={styles.empty}><h2>這個階段還沒有考卷</h2><button type="button" className={styles.primary} disabled={working||doc!.exams.length>=100} onClick={addExam}>＋ 新增第一張考卷</button></section>:<MatrixScroll key={`${mode}:${phase}:${exams.length}`} completion={false} label="成績" regionLabel="全班成績表，可左右拖動，學生欄固定" scrollClassName={styles.scroll}>
 <table className={styles.table}><thead><tr><th scope="col"><div className={styles.studentLabel}><span>座號</span><span>姓名</span></div></th>{mode === 'quiz' ? <>{exams.map(e => <th key={e.id} scope="col"><strong>{e.name}</strong><span>{e.range}</span></th>)}<th scope="col">小考平均</th></> : mode==='semester'?<><th scope="col">定期一成績</th><th scope="col">定期二成績</th><th scope="col">學期成績</th><th scope="col">排名</th></>: <>{columns.map(c=><th scope="col" key={c.id} className={c.kind==='quiz'?styles.calculatedStart:undefined}><strong>{c.id==='exam'&&c.name==='大考'?(phase==='one'?'期中考':'期末考'):c.name}</strong><span>{c.kind==='quiz'?'自動計算':'老師填寫'} · {doc!.weights[phase][c.id]}%</span></th>)}<th scope="col"><strong>平時平均</strong><span>自動計算</span></th><th scope="col"><strong>{phaseNames[phase]}成績</strong><span>自動計算</span></th><th scope="col"><strong>排名</strong><span>同分同名次</span></th></>}</tr></thead>
 <tbody>{students.map(s => { const totals = phaseGrades(doc!, s.id, phase); return <tr key={s.id}><th scope="row"><div className={styles.studentLabel}><span>{s.seat}</span><span>{s.name}</span></div></th>{mode === 'quiz' ? <>{exams.map(e => <td key={e.id}><Score key={`${selected}:${e.id}:${s.id}`} value={doc!.scores[e.id]?.[s.id]} draft={drafts[`${e.id}:${s.id}`]} onPaste={text=>pasteScores(text,s.id,e.id)} label={`${s.seat}號${s.name} ${e.name}成績`} disabled={working} onChange={n => number(`${e.id}:${s.id}`, n, (d, v) => { d.scores[e.id] ??= {}; if (v === null)
            delete d.scores[e.id][s.id];
        else
            d.scores[e.id][s.id] = v; })}/></td>)}<td className={styles.result}><GradeValue value={totals.quiz}/></td></> : mode==='semester'?<><td className={styles.result}><GradeValue value={phaseGrades(doc!,s.id,'one').total}/></td><td className={styles.result}><GradeValue value={phaseGrades(doc!,s.id,'two').total}/></td><td className={styles.total}><GradeValue value={semesterGrade(doc!,s.id)}/></td><td className={styles.result}>{gradeRank(semesterRanks,s.id)??'—'}</td></>:<>{columns.map(c=>c.kind==='quiz'?<td key={c.id} className={`${styles.result} ${styles.calculatedStart}`}><GradeValue value={totals.quiz}/></td>:<td key={c.id}><Score key={`${selected}:${phase}:${c.id}:${s.id}`} value={doc!.marks[s.id]?.[phase]?.[c.id]} draft={drafts[`${phase}:${c.id}:${s.id}`]} onPaste={text=>pasteScores(text,s.id,c.id)} label={`${s.seat}號${s.name} ${phaseNames[phase]}${c.name}成績`} disabled={working} onChange={n=>number(`${phase}:${c.id}:${s.id}`,n,(d,v)=>{d.marks[s.id]??={};d.marks[s.id][phase]??={};if(v===null)delete d.marks[s.id][phase]![c.id];else d.marks[s.id][phase]![c.id]=v;})}/></td>)}<td className={styles.result}><GradeValue value={totals.regular}/></td><td className={styles.total}><GradeValue value={totals.total}/></td><td className={styles.result}>{gradeRank(phaseRanks,s.id)??'—'}</td></>}</tr>; })}</tbody>
 {mode === 'quiz' && <tfoot>{[['班平均', mean], ['中位數', median]].map(([label, calculate]) => <tr key={String(label)}><th scope="row">{String(label)}</th>{exams.map(e => <td key={e.id}><GradeValue value={(calculate as typeof mean)(students.map(s => doc!.scores[e.id]?.[s.id]))}/></td>)}<td>—</td></tr>)}</tfoot>}</table></MatrixScroll>}
 {(mode!=='quiz'||exams.length>0)&&<p className={styles.hint}>空白不計入，已有成績先算平均。{mode === 'quiz' ? '小考預設等權重。' : mode==='semester'?'學期成績依兩次定期比重計算。':'小考平均自動帶入，其餘項目由老師輸入。'}</p>}
 {!students.length && <p>請先在班級設定加入學生。</p>}
 <details className={styles.manage}><summary>科目管理</summary><div className={styles.inline}><label>科目名稱<input maxLength={40} value={book.name} disabled={working} onChange={e => { setBooks(old => old.map(b => b.id === selected ? { ...b, name: e.target.value } : b)); editRevision.current++;setError(false);setDirty(true); }}/></label><button disabled={pending || dirty} onClick={() => { if (window.confirm('停用此科目？成績保留，可以復原。'))
            void persist({ ...book, archived: true }); }}>停用科目</button></div></details>
 </>}
 {books.some(b => b.archived) && <details className={styles.manage}><summary>已停用科目</summary>{books.filter(b => b.archived).map(b => <div key={b.id} className={styles.inline}>{b.name}<button disabled={pending || dirty} onClick={() => void persist({ ...b, archived: false })}>復原</button></div>)}</details>}
 </main>;
}
