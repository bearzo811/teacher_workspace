import test from 'node:test';
import assert from 'node:assert/strict';
import {orderDebt} from '../lib/debt-order';
test('personal debt order preserves overrides and new default order, without resurrecting stale debt',()=>{
 const items=[{id:'new'},{id:'old'},{id:'passport'},{id:'reading'}];
 assert.deepEqual(orderDebt(items).map(x=>x.id),items.map(x=>x.id));
 assert.deepEqual(orderDebt(items,['deleted','passport','old','passport']).map(x=>x.id),['passport','old','new','reading']);
 assert.deepEqual(items.map(x=>x.id),['new','old','passport','reading']);
});

test('pointer and keyboard ordering share a bounded move without mutating or losing items',async()=>{
 const {moveDebtItem}=await import('../lib/debt-order');
 const input=[{id:'a'},{id:'b'},{id:'c'}];
 assert.deepEqual(moveDebtItem(input,'c',0).map(x=>x.id),['c','a','b']);
 assert.deepEqual(moveDebtItem(input,'a',2).map(x=>x.id),['b','c','a']);
 assert.deepEqual(moveDebtItem(input,'b',-99).map(x=>x.id),['b','a','c']);
 assert.deepEqual(moveDebtItem(input,'missing',0),input);assert.deepEqual(input.map(x=>x.id),['a','b','c']);
});
