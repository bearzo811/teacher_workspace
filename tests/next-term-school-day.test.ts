import test from 'node:test';
import assert from 'node:assert/strict';
import {findNextTermSchoolDay} from '../src/lib/next-term-school-day';
const term={startsOn:'2026-08-31',endsOn:'2027-01-20'};
test('Friday assignments skip holidays, consecutive holidays and respect make-up school days',()=>{
 assert.equal(findNextTermSchoolDay('2026-10-16',term,{}),'2026-10-19');
 assert.equal(findNextTermSchoolDay('2026-10-16',term,{'2026-10-19':true}),'2026-10-20');
 assert.equal(findNextTermSchoolDay('2026-10-16',term,{'2026-10-19':true,'2026-10-20':true}),'2026-10-21');
 assert.equal(findNextTermSchoolDay('2026-10-16',term,{'2026-10-17':false}),'2026-10-17');
 assert.equal(findNextTermSchoolDay('2027-01-20',term,{}),null);
 assert.equal(findNextTermSchoolDay('2026-08-28',term,{'2026-08-31':false}),'2026-08-31');
});
