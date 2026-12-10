export type Phase = 'one' | 'two';
export type Components = {
    exam: number;
    quiz: number;
    homework: number;
    attitude: number;
};
export type Exam = {
    id: string;
    name: string;
    range: string;
    phase: Phase;
    weight: number;
    archived: boolean;
};
export type GradeComponent = {id:string;name:string;kind:'exam'|'quiz'|'manual';archived:boolean};
export type PhaseMarks = Record<string,number>;
export const defaultGradeComponents:GradeComponent[]=[{id:'exam',name:'大考',kind:'exam',archived:false},{id:'quiz',name:'小考',kind:'quiz',archived:false},{id:'homework',name:'作業',kind:'manual',archived:false},{id:'attitude',name:'上課態度',kind:'manual',archived:false}];
export function gradeComponents(doc:GradeDocument){return doc.components??defaultGradeComponents;}
export function activeGradeComponents(doc:GradeDocument){return gradeComponents(doc).filter(c=>!c.archived);}
export function lowGrade(n:number|null|undefined){return n!=null&&Number.isFinite(n)&&Math.round(n*100)<6000;}
export function componentProblem(doc:GradeDocument){const all=gradeComponents(doc),active=all.filter(c=>!c.archived);return all.length>20||!active.length||active.some(c=>!c.name.trim()||c.name.trim().length>40)||new Set(active.map(c=>c.name.trim().toLocaleLowerCase())).size!==active.length;}

export type GradeDocument = {
    components?: GradeComponent[];
    exams: Exam[];
    scores: Record<string, Record<string, number>>;
    marks: Record<string, Partial<Record<Phase, PhaseMarks>>>;
    weights: Record<Phase, Components & Record<string,number>> & {
        semester: {
            one: number;
            two: number;
        };
    };
};
export type GradeBook = {
    id: string;
    name: string;
    version: number;
    archived: boolean;
    document: GradeDocument;
};
export type GradeStudent = {
    id: string;
    seat: number;
    name: string;
};
export const phaseNames: Record<Phase, string> = { one: '定期一', two: '定期二' };
export const componentNames: Record<keyof Components, string> = { exam: '大考', quiz: '小考', homework: '作業', attitude: '上課態度' };
export const componentKeys = ['exam', 'quiz', 'homework', 'attitude'] as const;
export function emptyGrades(): GradeDocument { return { exams: [], scores: {}, marks: {}, weights: { one: { exam: 50, quiz: 20, homework: 20, attitude: 10 }, two: { exam: 50, quiz: 20, homework: 20, attitude: 10 }, semester: { one: 50, two: 50 } } }; }
export function scoreValue(value: string): number | null | undefined { if (value.trim() === '')
    return null; if (!/^\d{1,3}(\.\d{1,2})?$/.test(value.trim()))
    return undefined; const n = Number(value); return n >= 0 && n <= 100 ? n : undefined; }
export function mean(values: (number | null | undefined)[]) { const present = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v)); return present.length ? present.reduce((a, b) => a + b, 0) / present.length : null; }
export function median(values: (number | null | undefined)[]) { const present = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v)).sort((a, b) => a - b); const n = present.length; return n ? (present[Math.floor((n - 1) / 2)] + present[Math.floor(n / 2)]) / 2 : null; }
/** Missing components contribute neither points nor weight. Zero is a real grade. */
export function weighted(values: {
    score: number | null | undefined;
    weight: number;
}[]) { const present = values.filter(v => v.score != null && Number.isFinite(v.score) && v.weight > 0); const total = present.reduce((n, v) => n + v.weight, 0); return total ? present.reduce((n, v) => n + v.score! * v.weight, 0) / total : null; }
export function quizAverage(doc: GradeDocument, student: string, phase: Phase) { return weighted(doc.exams.filter(e => !e.archived && e.phase === phase).map(e => ({ score: doc.scores[e.id]?.[student], weight: e.weight }))); }
export function phaseGrades(doc: GradeDocument, student: string, phase: Phase) {
 const marks=doc.marks[student]?.[phase]??{},quiz=quizAverage(doc,student,phase);
 const parts=activeGradeComponents(doc).map(c=>({kind:c.kind,score:c.kind==='quiz'?quiz:marks[c.id],weight:doc.weights[phase][c.id]??0}));
 return {quiz,regular:weighted(parts.filter(c=>c.kind!=='exam')),total:weighted(parts)};
}
export function semesterGrade(doc: GradeDocument, student: string) { return weighted((['one', 'two'] as const).map(p => ({ score: phaseGrades(doc, student, p).total, weight: doc.weights.semester[p] }))); }
export function gradeText(value: number | null | undefined) { return value == null ? '—' : value.toFixed(2); }

/** Competition ranking; grades identical at the displayed precision share a place. */
export function gradeRank(rows:{id:string;score:number|null}[],student:string){
 const score=rows.find(r=>r.id===student)?.score;
 if(score==null)return null;
 const shown=Math.round(score*100);
 return 1+rows.filter(r=>r.score!==null&&Math.round(r.score*100)>shown).length;
}

/** Apply an acknowledgement without replacing edits made while the request was in flight. */
export function acknowledgeGradeSave(current:GradeBook,sent:GradeBook,version:number,newer:boolean):GradeBook {
 return newer?{...current,version}:{...sent,version};
}
