import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {DebtSheets} from '../app/workspace/debts/print/sheets';
test('class printing retains every student, isolates their items, and starts each checklist on a fresh page',()=>{
 const html=renderToStaticMarkup(<DebtSheets sheets={[{id:'a',seat:1,name:'<學生甲>',rows:[]},{id:'b',seat:2,name:'學生乙',rows:[{id:'x',label:'數習 3–5',status:'待確認'}]}]} className="甲班" termName="上學期" from="2026-09-01" day="2026-12-02"/>);
 assert.equal((html.match(/<section/g)??[]).length,2);
 assert.equal((html.match(/數習 3–5/g)??[]).length,1);
 assert.match(html,/&lt;學生甲&gt;/);assert.match(html,/沒有待完成項目/);assert.match(html,/待確認/);
 assert.match(html,/break-after:page/);assert.match(html,/last-child\{break-after:auto/);
 assert.match(html,/thead\{display:table-header-group/);
});
