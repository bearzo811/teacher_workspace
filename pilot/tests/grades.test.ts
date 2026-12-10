import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { emptyGrades, phaseGrades, semesterGrade, quizAverage, mean, median, scoreValue } from '../lib/grades';
import { verifyIsolatedExport } from '../scripts/isolated-export-verifier';
import type { ClassExport } from '../lib/class-export';
import { testDatabase } from './helpers/database';
test('grades exclude blanks, preserve zero, weight available results, and never double-count regular average', () => {
    const d = emptyGrades(), student = randomUUID(), exam = randomUUID();
    assert.equal(phaseGrades(d, student, 'one').total, null);
    assert.equal(semesterGrade(d, student), null);
    d.marks[student] = { one: { exam: 80 } };
    assert.equal(phaseGrades(d, student, 'one').total, 80);
    d.exams = [{ id: exam, name: '測驗', range: 'U1', phase: 'one', weight: 1, archived: false }];
    d.scores[exam] = { [student]: 60 };
    d.marks[student].one = { exam: 80, homework: 100, attitude: 90 };
    assert.equal(phaseGrades(d, student, 'one').total, 81);
    assert.equal(phaseGrades(d, student, 'one').regular, 82);
    d.marks[student].two = { exam: 0 };
    assert.equal(semesterGrade(d, student), 40.5);
    d.weights.semester = { one: 40, two: 60 };
    assert.equal(semesterGrade(d, student), 32.4);
    d.exams[0].archived = true;
    assert.equal(quizAverage(d, student, 'one'), null);
    assert.equal(mean([0, 100, undefined]), 50);
    assert.equal(median([80, 60, null, 0]), 60);
    assert.equal(scoreValue(''), null);
    assert.equal(scoreValue('0'), 0);
    assert.equal(scoreValue('99.25'), 99.25);
    for (const value of ['-1', '101', 'NaN', '1e2', '99.999'])
        assert.equal(scoreValue(value), undefined);
});
test('gradebooks isolate teachers, reject cross-class students/stale term, replay safely, and export with history', async () => {
    const { db, teacher, login } = await testDatabase('0066'), owner = randomUUID(), other = randomUUID(), book = randomUUID();
    try {
        await teacher(owner);
        const room = (await db.query<{
            id: string;
        }>("select create_pilot_class_with_modules('成績測試',array['base']) id")).rows[0].id;
        const student = (await db.query<{
            id: string;
        }>("select add_pilot_student($1,1,'虛構學生') id", [room])).rows[0].id;
        const term = (await db.query<{
            id: string;
        }>("select create_pilot_term($1,'測試學期','2026-09-01','2027-01-20') id", [room])).rows[0].id;
        const d = emptyGrades(), exam = randomUUID();
        d.exams = [{ id: exam, name: '小考1', range: 'U1', phase: 'one', weight: 1, archived: false }];
        d.scores[exam] = { [student]: 0 };
        const save = (version: number, doc = d, archived = false) => db.query<{
            v: number;
        }>('select save_pilot_gradebook($1,$2,$3,$4,$5,$6,$7) v', [room, term, book, version, '國語', JSON.stringify(doc), archived]);
        assert.equal((await save(0)).rows[0].v, 1);
        assert.equal((await save(0)).rows[0].v, 1);
        d.scores[exam][student] = 60;
        assert.equal((await save(1)).rows[0].v, 2);
        const stale = structuredClone(d);
        stale.scores[exam][student] = 70;
        await assert.rejects(save(1, stale), /changed/i);
        assert.equal((await save(2, d, true)).rows[0].v, 3);
        assert.equal((await save(3)).rows[0].v, 4);
        await teacher(other);
        const foreign = (await db.query<{
            id: string;
        }>("select create_pilot_class_with_modules('他班',array['base']) id")).rows[0].id;
        const peer = (await db.query<{
            id: string;
        }>("select add_pilot_student($1,1,'他班學生') id", [foreign])).rows[0].id;
        assert.equal((await db.query('select * from pilot_gradebooks')).rows.length, 0);
        await assert.rejects(save(4), /denied/i);
        await login(owner);
        const bad = structuredClone(d);
        bad.scores[exam][peer] = 70;
        await assert.rejects(save(4, bad), /student/i);
        bad.scores[exam] = { [student]: 101 };
        await assert.rejects(save(4, bad), /grade/i);
        const weights = structuredClone(d);
        weights.weights.one.quiz = 21;
        await assert.rejects(save(4, weights), /100/i);
        await assert.rejects(db.query("update pilot_gradebooks set name='違規'"), /permission/i);
        const exported = (await db.query<{
            v: ClassExport;
        }>('select export_pilot_class($1) v', [room])).rows[0].v;
        const snapshot = JSON.parse(exported.payload);
        assert.equal(snapshot.schema_revision, 66);
        assert.equal(snapshot.tables.pilot_gradebooks.length, 1);
        const restored = await verifyIsolatedExport(exported, room);
        assert.equal(restored.businessDataMatches, true);
        await db.query("select create_pilot_term($1,'新學期','2027-02-01','2027-06-30')", [room]);
        await db.exec('reset role');
        await db.query('update pilot_terms set active=false where class_id=$1', [room]);
        await login(owner);
        await assert.rejects(save(4), /term/i);
        await db.exec('reset role;set role anon');
        await assert.rejects(db.query('select * from pilot_gradebooks'), /permission/i);
        await assert.rejects(save(4), /permission/i);
    }
    finally {
        await db.close();
    }
});
