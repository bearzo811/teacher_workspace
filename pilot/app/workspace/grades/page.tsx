import Link from 'next/link';
import { redirect } from 'next/navigation';
import { workspaceContext } from '../../../lib/workspace-context';
import { GradesEditor } from './editor';
import type { GradeBook, GradeStudent } from '../../../lib/grades';
export const dynamic = 'force-dynamic';
export default async function GradesPage() {
    if (process.env.PILOT_GRADES_ENABLED !== 'true')
        redirect('/workspace');
    const { client, classroom, classError } = await workspaceContext();
    if (classError)
        return <main><h1>成績登記</h1><p role="alert">班級暫時無法載入。</p></main>;
    if (!classroom)
        return <main><h1>成績登記</h1><Link href="/workspace/settings">先建立班級與學生名冊</Link></main>;
    const term = await client.from('pilot_terms').select('id,name').eq('class_id', classroom.id).eq('active', true).maybeSingle();
    if (term.error)
        return <main><h1>成績登記</h1><p role="alert">學期暫時無法載入，請重新整理。</p></main>;
    if (!term.data)
        return <main><h1>成績登記</h1><Link href="/workspace/calendar">先設定學期</Link></main>;
    const [roster, books] = await Promise.all([client.from('pilot_students').select('id,seat,name').eq('class_id', classroom.id).is('deleted_at', null).order('seat'), client.from('pilot_gradebooks').select('id,name,version,archived,document').eq('class_id', classroom.id).eq('term_id', term.data.id).order('name')]);
    if (roster.error || books.error)
        return <main><h1>成績登記</h1><p role="alert">成績暫時無法載入，請重新整理後再試。</p></main>;
    return <GradesEditor key={term.data.id} classId={classroom.id} termId={term.data.id} termName={term.data.name} students={roster.data as GradeStudent[]} initial={books.data as GradeBook[]}/>;
}
