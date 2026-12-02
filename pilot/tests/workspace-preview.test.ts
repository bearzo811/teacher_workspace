import test from 'node:test';
import assert from 'node:assert/strict';
import {counts,fixture,transition} from '../app/demo/workspace/model';
test('workspace preview failure preserves both the pending count and teacher decision for retry',()=>{
 let tasks=fixture('failure');const id=tasks[0].id;
 tasks=transition(tasks,id,'correction');tasks=transition(tasks,id,'start');tasks=transition(tasks,id,'failure');
 assert.equal(tasks[0].decision,'correction');assert.equal(tasks[0].phase,'error');assert.equal(counts(tasks).all,5);
 tasks=transition(tasks,id,'start');tasks=transition(tasks,id,'success');
 assert.equal(tasks[0].decision,'correction');assert.equal(tasks[0].phase,'done');assert.equal(counts(tasks).homework,2);assert.equal(counts(tasks).all,4);
});
test('workspace preview only completes a started request and ignores repeat completion',()=>{
 const original=fixture('normal'),id=original[0].id;
 assert.deepEqual(transition(original,id,'success'),original);
 const complete=transition(transition(original,id,'start'),id,'success');
 assert.deepEqual(transition(complete,id,'success'),complete);assert.deepEqual(transition(complete,id,'start'),complete);
 assert.equal(counts(complete).all,4);
});
test('empty and long scenarios are explicit synthetic data with stable unique task identities',()=>{
 assert.equal(counts(fixture('empty')).all,0);const long=fixture('long');assert.equal(long.length,30);assert.equal(new Set(long.map(t=>t.id)).size,30);assert.ok(long.every(t=>t.student.startsWith('示範學生')));
});
