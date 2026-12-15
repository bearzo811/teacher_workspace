import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
import {debtOverviewRows} from '../lib/debt-overview';
import type {DebtAssignment} from '../lib/debts';
const require=createRequire(import.meta.url);
require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({},{get:(_target,key)=>String(key)})};};
const {DebtOverview}=require('../app/workspace/debts/overview');
const term={id:'t',name:'上學期',start_date:'2026-08-31',end_date:'2027-01-20',active:true},students=[{id:'a',seat:1,name:'<長姓名&學生>'},{id:'b',seat:2,name:'已完成學生'}];
const assignments:DebtAssignment[]=[{id:'notice',workbook_id:'b',content:'簽名',contact_day:'2026-11-30',due_day:'2026-12-01',blocks_break:false,blocks_shop:true},{id:'pending',workbook_id:'b',content:'習作',contact_day:'2026-12-01',due_day:'2026-12-02',blocks_break:false,blocks_shop:false}];
const base={students,term,cutoff:'2026-12-02',assignments,checks:[{assignment_id:'pending',student_id:'a',status:'pending'},...assignments.map(a=>({assignment_id:a.id,student_id:'b',status:'completed'}))],books:[{id:'b',subject:'其他',name:'作業'}],plans:[],passportChecks:[],readingChecks:[],includeReading:false,preferences:[]};
test('overview composes existing rules, preserves completed students and independently labels break/shop',()=>{
 const rows=debtOverviewRows({...base,preferences:[{student_id:'a',term_id:'t',ordered_keys:['gone','notice'],show_more:false,version:2}]});
 assert.equal(rows.length,2);assert.equal(rows[0].ordered[0].id,'notice');assert.equal(rows[0].blocksBreak,false);assert.equal(rows[0].blocksShop,true);assert.equal(rows[0].counts.pending,1);assert.equal(rows[0].showMore,false);assert.equal(rows[1].ordered.length,0);assert.equal(rows[1].homework.length,2);assert.equal(rows[1].blocksShop,false);
 assert.equal(debtOverviewRows({...base,preferences:[{student_id:'a',term_id:'other',ordered_keys:['notice'],show_more:false,version:1}]})[0].ordered[0].id,'pending');
 const html=renderToStaticMarkup(<DebtOverview rows={rows} classId="c" termId="t" from="2026-08-31" day="2026-12-02" active preferencesReady={false}/>);
 assert.match(html,/可以下課/);assert.match(html,/商店暫停/);assert.doesNotMatch(html,/待完成狀態|項待完成|未交 1|待確認 1/);assert.match(html,/&lt;長姓名&amp;學生&gt;/);assert.match(html,/student=a&amp;term=t&amp;from=2026-08-31&amp;day=2026-12-02/);
 assert.doesNotMatch(html,/下一個先完成|明細／|作業狀態（含已完成）/);
 const demo=renderToStaticMarkup(<DebtOverview rows={rows} classId="c" termId="t" from="2026-08-31" day="2026-12-02" active preferencesReady={false} preview/>);
 assert.match(demo,/href="\/demo\/debts\/print\?student=a"/);assert.doesNotMatch(demo,/href="\/workspace\/debts\/print/);
});
test('simple ordering contains one task list and preserves hidden display preferences without unrelated details',()=>{
 const {OrderEditor}=require('../app/workspace/debts/order-editor');
 const {AppRouterContext}=require('next/dist/shared/lib/app-router-context.shared-runtime');
 const render=(showMore:boolean)=>renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){}}}><OrderEditor classroom="c" student="a" term="t" items={[{id:'x',label:'數習 1–3'},{id:'y',label:'國語護照 W3'}]} showMore={showMore} version={1} preview inline simple initialExpanded hideToggle/></AppRouterContext.Provider>);
 const html=render(true);assert.equal((html.match(/<ol/g)??[]).length,1);assert.match(html,/儲存順序/);assert.match(html,/改用點選排序/);assert.equal((html.match(/數習 1–3<\/span>/g)??[]).length,1);assert.doesNotMatch(html,/<select|<details|下一個<|class="result" role="status"/);assert.match(html,/type="hidden" name="show_more" value="yes"/);assert.doesNotMatch(html,/type="checkbox"|位置 |全部作業與狀態|電子白板顯示後面兩項/);
 assert.doesNotMatch(render(false),/name="show_more"/);
});
test('learning eligibility uses current week and completed months without inventing early debt',()=>{
 const early=debtOverviewRows({...base,cutoff:'2026-09-01',includeReading:true,plans:[{id:'p',name:'國語護照',first_week:3,last_week:3,archived:false}]});assert.equal(early[0].ordered.length,0);assert.equal(early[0].blocksBreak,false);
 const due=debtOverviewRows({...base,includeReading:true,plans:[{id:'p',name:'國語護照',first_week:3,last_week:3,archived:false}]});assert.equal(due[0].counts.passport,1);assert.equal(due[0].counts.reading,6);assert.equal(due[0].blocksBreak,true);
});
