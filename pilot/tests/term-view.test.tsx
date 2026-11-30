import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {termView} from '../lib/term-view';
import {ActivationReview} from '../app/workspace/calendar/activation-review';
const old={id:'old',name:'舊學期',start_date:'2026-09-01',end_date:'2027-01-20',active:false},active={...old,id:'active',start_date:'2027-02-01',end_date:'2027-06-30',active:true};
test('editable calendar and duty selection reject foreign terms and malformed months rather than replacing targets',()=>{
 assert.equal(termView([old,active],undefined,undefined,'2027-03-10').term?.id,'active');
 assert.equal(termView([old,active],'old',undefined,'2027-03-10').month,'2026-09');
 assert.equal(termView([old,active],'old','2027-01','2027-03-10').month,'2027-01');
 for(const id of ['foreign','', 'deleted']){const view=termView([old,active],id,undefined,'2027-03-10');assert.equal(view.term,null);assert.equal(view.invalid,true);}
 for(const month of ['','2027-13','2027-2','1999-12','2101-01'])assert.equal(termView([old,active],'old',month,'2027-03-10').invalid,true,month);
 assert.deepEqual(termView([],undefined,undefined,'2027-03-10'),{term:null,month:'2027-03',invalid:false});
});
test('activation review explains preserved settings without claiming automatic copying or disabling',()=>{
 const html=renderToStaticMarkup(React.createElement(ActivationReview,{name:'<新學期>'}));
 for(const text of ['&lt;新學期&gt;','舊學期紀錄保留','不會因換學期自動關閉','不會自動複製','不需要啟用舊學期'])assert.ok(html.includes(text),text);
 assert.doesNotMatch(html,/<(form|button|input|script)\b/);
});
