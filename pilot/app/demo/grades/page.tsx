import { GradesEditor } from '../../workspace/grades/editor';
import { emptyGrades } from '../../../lib/grades';
import visual from '../../workspace/visual.module.css';
export default async function DemoGrades({ searchParams }: {
    searchParams: Promise<{
        count?: string;
        exams?: string;
    }>;
}) {
    const p = await searchParams, count = [9, 20, 35].includes(Number(p.count)) ? Number(p.count) : 9, n = [0, 2, 8, 40].includes(Number(p.exams)) ? Number(p.exams) : 8;
    const students = Array.from({ length: count }, (_, i) => ({ id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`, seat: i + 1, name: `虛構學生${i + 1}` })), doc = emptyGrades();
    doc.exams = Array.from({ length: n }, (_, i) => ({ id: `10000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`, name: `小考${i + 1}`, range: `U${i + 1}`, phase: 'one' as const, weight: 1, archived: false }));
    for (const e of doc.exams)
        doc.scores[e.id] = Object.fromEntries(students.filter((_, i) => i % 4 !== 3).map((s, i) => [s.id, i === 0 ? 0 : 60 + i]));
    return <div className={visual.surface}><p style={{ padding: '0 28px' }}>虛構成績預覽，不讀寫班級資料。</p><GradesEditor preview classId="fixture" termId="fixture" termName="虛構學期" initial={[{ id: 'fixture', name: '國語', version: 1, archived: false, document: doc }]} students={students}/></div>;
}
