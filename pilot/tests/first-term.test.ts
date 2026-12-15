import test from 'node:test';
import assert from 'node:assert/strict';
import {schoolPeriod,termError} from '../lib/first-term';
test('school year rolls over in August and semester in February',()=>{
 for(const [day,year,semester] of [['2026-07-31',114,'下學期'],['2026-08-01',115,'上學期'],['2027-01-31',115,'上學期'],['2027-02-01',115,'下學期']] as const)
  assert.deepEqual(schoolPeriod(day),{year,semester});
});
test('require two ordered dates within calendar limit',()=>{
 for(const end of ['','2026-08-31','2026-09-01','2028-01-01'])assert.ok(termError('2026-09-01',end));
 assert.equal(termError('2026-09-01','2027-01-20'),'');
});
