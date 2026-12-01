import test from 'node:test';
import assert from 'node:assert/strict';
import { coinEffectTransition as change } from '../src/lib/coinPolicy';
test('deductions stop at zero and cancellation refunds only the actual charge', () => {
  assert.deepEqual(change(2,0,-5),{delta:-2,balanceAfter:0,appliedAmount:-2});
  assert.deepEqual(change(0,-2,0),{delta:2,balanceAfter:2,appliedAmount:0});
  assert.equal(change(0,0,-5).delta,0);
  assert.equal(change(0,0,8).balanceAfter,8);
});
test('reward spent before cancellation does not become debt or mint coins on reactivation', () => {
  const cancelled=change(1,8,0);
  assert.deepEqual(cancelled,{delta:-1,balanceAfter:0,appliedAmount:7});
  assert.deepEqual(change(0,cancelled.appliedAmount,8),{delta:1,balanceAfter:1,appliedAmount:8});
});
