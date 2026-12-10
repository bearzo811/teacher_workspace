import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {Data} from '../app/display/debts/view';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};};
const {DebtsView}=require('../app/display/debts/view');
const data:Data={day:'2026-12-08',students:[{id:'s',seat:1,name:'同學'}],assignments:['a','b','c'].map((id,i)=>({id,book_name:`簿本${i}`,content:`內容${i}`,contact_day:'2026-12-07',due_day:'2026-12-08',workbook_id:'book',blocks_break:false,blocks_shop:true})),checks:[{student_id:'s',assignment_id:'a',status:'pending'},{student_id:'s',assignment_id:'b',status:'correction'}],learning:{term:{id:'t',name:'學期',start_date:'2026-09-01',end_date:'2027-01-20',active:true},plans:[],passport_checks:[],reading_checks:[],reading_enabled:false}};
test('debt action language preserves personal order, disclosure and separate eligibility',()=>{
 const render=(keys:string[],show=true)=>renderToStaticMarkup(<DebtsView data={{...data,preferences:[{student_id:'s',term_id:'t',ordered_keys:keys,show_more:show,version:1}]}}/>);
 assert.match(render(['a']),/等老師檢查/);assert.match(render(['b']),/請訂正/);assert.match(render(['c']),/請繳交/);
 const hidden=render(['b'],false);assert.doesNotMatch(hidden,/<ol/);assert.match(hidden,/可以下課/);assert.match(hidden,/商店暫停/);assert.match(hidden,/作業 3 項/);
 assert.match(render(['b']),/<ol/);
});

test('debt cards keep a ten-person page and legacy primary hierarchy',()=>{
 const students=Array.from({length:35},(_,i)=>({id:`s${i+1}`,seat:i+1,name:`同學${i+1}`}));
 const html=renderToStaticMarkup(<DebtsView data={{...data,students}}/>);
 assert.equal((html.match(/<article/g)??[]).length,10);assert.match(html,/下一個先完成/);assert.match(html,/10 同學10/);assert.doesNotMatch(html,/11 同學11/);
});
test('calendar removes activity details while keeping months and countdowns',()=>{
 const {CalendarView}=require('../app/display/calendar/view');
 const html=renderToStaticMarkup(<CalendarView data={{today:'2026-12-10',month:'2026-12-01',term:data.learning.term,days:[],events:[{id:'e',title:'活動',day:'2026-12-11',note:'備註'}],countdowns:Array.from({length:10},(_,i)=>({id:`e${i}`,title:`倒數活動${i+1}`,day:'2026-12-11',note:'備註'}))}}/>);
 assert.doesNotMatch(html,/活動詳情|<select|關閉詳情/);assert.match(html,/月份切換/);assert.match(html,/活動倒數清單/);assert.match(html,/倒數活動10/);assert.doesNotMatch(html,/倒數分頁|下一頁/);assert.match(html,/活動/);
});
