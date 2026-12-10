'use client';
import React, { useEffect, useState, useRef } from 'react';
import { MatrixScroll } from '../homework/matrix-scroll';
import { saveGradebook } from './actions';
import { emptyGrades, scoreValue, mean, median, phaseGrades, semesterGrade, gradeText, phaseNames, componentNames, componentKeys, type GradeBook, type GradeDocument, type GradeStudent, type Phase } from '../../../lib/grades';
import styles from './grades.module.css';
function Score({ value, draft, label, onChange, disabled }: {
    value: number | undefined;
    draft?: string;
    label: string;
    onChange: (value: string) => void;
    disabled: boolean;
}) {
    const text = draft ?? (value === undefined ? '' : String(value)), invalid = scoreValue(text) === undefined;
    return <input aria-label={label} aria-invalid={invalid || undefined} disabled={disabled} type="text" inputMode="decimal" maxLength={6} value={text} onChange={e => onChange(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') {
        e.preventDefault();
        const cell = e.currentTarget.closest('td'), row = cell?.parentElement, next = row?.nextElementSibling;
        const input = next?.children[cell!.cellIndex]?.querySelector('input');
        if (input instanceof HTMLInputElement)
            input.focus();
    } }}/>;
}
export function GradesEditor({ classId, termId, termName, students, initial, preview = false }: {
    classId: string;
    termId: string;
    termName: string;
    students: GradeStudent[];
    initial: GradeBook[];
    preview?: boolean;
}) {
    const [books, setBooks] = useState(initial), [selected, setSelected] = useState(initial.find(b => !b.archived)?.id ?? ''), [mode, setMode] = useState<'quiz' | 'summary'>('quiz'), [phase, setPhase] = useState<Phase>('one'), [dirty, setDirty] = useState(false), [pending, setPending] = useState(false), [message, setMessage] = useState(''), [error, setError] = useState(false), [invalid, setInvalid] = useState<Record<string, boolean>>({}), [newName, setNewName] = useState(''), [drafts, setDrafts] = useState<Record<string, string>>({});
    const createId = useRef<string | null>(null);
    const book = books.find(b => b.id === selected), doc = book?.document;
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
    function edit(change: (next: GradeDocument) => void) { if (!book || pending)
        return; const next = structuredClone(book.document); change(next); setBooks(old => old.map(b => b.id === book.id ? { ...b, document: next } : b)); setDirty(true); setMessage(''); }
    function number(key: string, raw: string, change: (next: GradeDocument, n: number | null) => void) { const n = scoreValue(raw); setDrafts(old => ({ ...old, [key]: raw })); setInvalid(old => ({ ...old, [key]: n === undefined })); setDirty(true); setMessage(''); if (n !== undefined)
        edit(d => change(d, n)); }
    async function persist(next: GradeBook) { if (pending)
        return; if (preview) {
        setMessage('虛構預覽，不儲存到雲端。');
        return;
    } setPending(true); setError(false); setMessage('儲存中…'); let deadline:ReturnType<typeof setTimeout>|undefined; try {
        const result = await Promise.race([saveGradebook({ classId, termId, ...next }),new Promise<never>((_,reject)=>{deadline=setTimeout(()=>reject(new Error('Save outcome unknown')),20000);})]);
        if (!result.ok) {
            setError(true);
            setMessage(result.message);
            return;
        }
        setBooks(old => old.some(b => b.id === next.id) ? old.map(b => b.id === next.id ? { ...next, version: result.version } : b) : [...old, { ...next, version: result.version }]);
        setSelected(next.archived ? '' : next.id);
        setDirty(false);
        setInvalid({});
        setDrafts({});
        setMessage('已儲存');
        setNewName('');
        createId.current = null;
    }
    catch {
        setError(true);
        setMessage('儲存結果未確認，輸入仍保留，請重試。');
    }
    finally {
        clearTimeout(deadline);
        setPending(false);
    } }
    function choose(id: string) { if (dirty) {
        setError(true);
        setMessage('請先儲存目前科目的修改，再切換科目。');
        return;
    } setSelected(id); setInvalid({}); setDrafts({}); setMessage(''); }
    const badExams = doc?.exams.some(e => !e.name.trim() || !Number.isFinite(e.weight) || e.weight <= 0 || e.weight > 100);
    const exams = doc?.exams.filter(e => !e.archived && e.phase === phase) ?? [], bad = Object.entries(invalid).some(([key, value]) => value && !doc?.exams.some(e => e.archived && key.startsWith(e.id + ':'))), badWeights = doc && (['one', 'two'] as const).some(p => (componentKeys.some(k => !Number.isFinite(doc.weights[p][k]) || doc.weights[p][k] < 0 || doc.weights[p][k] > 100) || Math.abs(componentKeys.reduce((n, k) => n + doc.weights[p][k], 0) - 100) > 0.000001)) || doc && (Object.values(doc.weights.semester).some(n => !Number.isFinite(n) || n < 0 || n > 100) || Math.abs(doc.weights.semester.one + doc.weights.semester.two - 100) > 0.000001);
    return <main className={styles.page}><header className={styles.header}><div><h1>成績登記</h1><span>{termName}</span></div><div className={styles.save}><span role={error ? 'alert' : 'status'}>{message || (dirty ? '尚未儲存' : '')}</span>{book && <button className={styles.primary} disabled={pending || bad || !!badWeights || !!badExams || !book.name.trim() || !dirty} onClick={() => void persist(book)}>{pending ? '儲存中…' : '儲存成績'}</button>}</div></header>
 <div className={styles.tools}><label>科目<select aria-label="科目" disabled={pending} value={selected} onChange={e => choose(e.target.value)}><option value="">選擇科目</option>{books.filter(b => !b.archived).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label><details><summary>新增科目</summary><form className={styles.inline} onSubmit={e => { e.preventDefault(); if (dirty) {
        setMessage('請先儲存目前科目。');
        setError(true);
        return;
    } void persist({ id: (createId.current ??= crypto.randomUUID()), name: newName.trim(), version: 0, archived: false, document: emptyGrades() }); }}><label>科目名稱<input maxLength={40} required value={newName} disabled={pending} onChange={e => setNewName(e.target.value)} placeholder="例如：國語"/></label><button disabled={pending || !newName.trim()}>新增</button></form></details></div>
 {!book ? <p>選擇或新增科目，開始登記成績。</p> : <>
 <nav className={styles.tabs} aria-label="成績頁面"><button aria-pressed={mode === 'quiz'} onClick={() => setMode('quiz')}>小考登記</button><button aria-pressed={mode === 'summary'} onClick={() => setMode('summary')}>成績總表</button><label>階段<select aria-label="階段" value={phase} onChange={e => setPhase(e.target.value as Phase)}><option value="one">定期一</option><option value="two">定期二</option></select></label></nav>
 {book&&!book.name.trim()&&<p role="alert">請填寫科目名稱。</p>}{badExams && <p role="alert">每張考卷需要名稱，權重須介於0.01到100。</p>}{bad && <p role="alert">分數請填0–100，最多兩位小數；空白代表未登記。</p>}{badWeights && <p role="alert">每個階段及學期的比重合計須為100%，才能儲存。</p>}
 {mode === 'quiz' && <details className={styles.examSetup}><summary>新增／編輯考卷</summary><div className={styles.examList}>{doc!.exams.map(e => <div key={e.id} className={styles.inline}><label>名稱<input aria-label={`${e.name}考卷名稱`} maxLength={80} value={e.name} disabled={pending || e.archived} onChange={event => edit(d => { d.exams.find(x => x.id === e.id)!.name = event.target.value; })}/></label><label>範圍<input maxLength={120} value={e.range} disabled={pending || e.archived} placeholder="例如：U1–3" onChange={event => edit(d => { d.exams.find(x => x.id === e.id)!.range = event.target.value; })}/></label><label>階段<select value={e.phase} disabled={pending || e.archived} onChange={event => edit(d => { d.exams.find(x => x.id === e.id)!.phase = event.target.value as Phase; })}><option value="one">定期一</option><option value="two">定期二</option></select></label><label>權重<input type="number" min="0.01" max="100" step="0.01" value={e.weight} disabled={pending || e.archived} onChange={event => edit(d => { d.exams.find(x => x.id === e.id)!.weight = Number(event.target.value); })}/></label><button disabled={pending} onClick={() => { if (!e.archived && !window.confirm('移除此考卷後，不再列入平均；成績保留，可復原。'))
            return; edit(d => { const exam = d.exams.find(x => x.id === e.id)!; exam.archived = !exam.archived; }); }}>{e.archived ? '復原' : '移除'}</button></div>)}<button disabled={pending || doc!.exams.length >= 100} onClick={() => edit(d => { d.exams.push({ id: crypto.randomUUID(), name: `小考${d.exams.length + 1}`, range: '', phase, weight: 1, archived: false }); })}>＋ 新增考卷</button></div></details>}
 {mode === 'summary' && <details className={styles.examSetup}><summary>成績比重</summary><div className={styles.weights}>{(['one', 'two'] as const).map(p => <fieldset key={p}><legend>{phaseNames[p]}</legend>{componentKeys.map(k => <label key={k}>{componentNames[k]}<input type="number" aria-label={`${phaseNames[p]}${componentNames[k]}比重`} min="0" max="100" step="0.01" disabled={pending} value={doc!.weights[p][k]} onChange={e => edit(d => { d.weights[p][k] = Number(e.target.value); })}/> %</label>)}</fieldset>)}<fieldset><legend>學期成績</legend>{(['one', 'two'] as const).map(p => <label key={p}>{phaseNames[p]}<input type="number" aria-label={`學期${phaseNames[p]}比重`} min="0" max="100" step="0.01" disabled={pending} value={doc!.weights.semester[p]} onChange={e => edit(d => { d.weights.semester[p] = Number(e.target.value); })}/> %</label>)}</fieldset></div></details>}
 <p className={styles.hint}>空白不計入，已有成績先算平均。{mode === 'quiz' ? '小考預設等權重。' : '大考、作業及上課態度由老師輸入。'}</p>
 <MatrixScroll key={`${mode}:${phase}:${exams.length}`} completion={false} label="成績" regionLabel="全班成績表，可左右拖動，學生欄固定" scrollClassName={styles.scroll}>
 <table className={styles.table}><thead><tr><th scope="col">座號／姓名</th>{mode === 'quiz' ? <>{exams.map(e => <th key={e.id} scope="col"><strong>{e.name}</strong><span>{e.range}</span></th>)}<th scope="col">小考平均</th></> : <><th scope="col">{phase === 'one' ? '期中考' : '期末考'} {doc!.weights[phase].exam}%</th><th scope="col">小考 {doc!.weights[phase].quiz}%</th><th scope="col">作業 {doc!.weights[phase].homework}%</th><th scope="col">上課態度 {doc!.weights[phase].attitude}%</th><th scope="col">平時平均</th><th scope="col">{phaseNames[phase]}成績</th><th scope="col">學期成績</th></>}</tr></thead>
 <tbody>{students.map(s => { const totals = phaseGrades(doc!, s.id, phase); return <tr key={s.id}><th scope="row"><span>{s.seat}</span>{s.name}</th>{mode === 'quiz' ? <>{exams.map(e => <td key={e.id}><Score key={`${selected}:${e.id}:${s.id}`} value={doc!.scores[e.id]?.[s.id]} draft={drafts[`${e.id}:${s.id}`]} label={`${s.seat}號${s.name} ${e.name}成績`} disabled={pending} onChange={n => number(`${e.id}:${s.id}`, n, (d, v) => { d.scores[e.id] ??= {}; if (v === null)
            delete d.scores[e.id][s.id];
        else
            d.scores[e.id][s.id] = v; })}/></td>)}<td className={styles.result}>{gradeText(totals.quiz)}</td></> : <>{(['exam', 'quiz', 'homework', 'attitude'] as const).map(k => k === 'quiz' ? <td key={k} className={styles.result}>{gradeText(totals.quiz)}</td> : <td key={k}><Score key={`${selected}:${phase}:${k}:${s.id}`} value={doc!.marks[s.id]?.[phase]?.[k]} draft={drafts[`${phase}:${k}:${s.id}`]} label={`${s.seat}號${s.name} ${phaseNames[phase]}${componentNames[k]}成績`} disabled={pending} onChange={n => number(`${phase}:${k}:${s.id}`, n, (d, v) => { d.marks[s.id] ??= {}; d.marks[s.id][phase] ??= {}; if (v === null)
            delete d.marks[s.id][phase]![k];
        else
            d.marks[s.id][phase]![k] = v; })}/></td>)}<td className={styles.result}>{gradeText(totals.regular)}</td><td className={styles.total}>{gradeText(totals.total)}</td><td className={styles.total}>{gradeText(semesterGrade(doc!, s.id))}</td></>}</tr>; })}</tbody>
 {mode === 'quiz' && <tfoot>{[['班平均', mean], ['中位數', median]].map(([label, calculate]) => <tr key={String(label)}><th scope="row">{String(label)}</th>{exams.map(e => <td key={e.id}>{gradeText((calculate as typeof mean)(students.map(s => doc!.scores[e.id]?.[s.id])))}</td>)}<td>—</td></tr>)}</tfoot>}</table></MatrixScroll>
 {!students.length && <p>請先在班級設定加入學生。</p>}
 <details className={styles.manage}><summary>科目管理</summary><div className={styles.inline}><label>科目名稱<input maxLength={40} value={book.name} disabled={pending} onChange={e => { setBooks(old => old.map(b => b.id === selected ? { ...b, name: e.target.value } : b)); setDirty(true); }}/></label><button disabled={pending || dirty} onClick={() => { if (window.confirm('停用此科目？成績保留，可以復原。'))
            void persist({ ...book, archived: true }); }}>停用科目</button></div></details>
 </>}
 {books.some(b => b.archived) && <details className={styles.manage}><summary>已停用科目</summary>{books.filter(b => b.archived).map(b => <div key={b.id} className={styles.inline}>{b.name}<button disabled={pending || dirty} onClick={() => void persist({ ...b, archived: false })}>復原</button></div>)}</details>}
 </main>;
}
