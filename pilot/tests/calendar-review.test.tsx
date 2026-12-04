import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
import {calendarMonthDays,shiftCalendarMonth} from '../lib/calendar-review';
const require=createRequire(import.meta.url),{AppRouterContext}=require('../node_modules/next/dist/shared/lib/app-router-context.shared-runtime');
require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};};
const {CalendarReview}=require('../app/workspace/calendar/review');
const term={id:'term',name:'測試學期',start_date:'2026-08-31',end_date:'2027-01-20',active:true};
const events=[{id:'one',title:'<班級活動>',day:'2026-12-04',note:'帶水壺',countdown:false,archived:false},{id:'next',title:'跨年活動',day:'2027-01-08',note:'',countdown:true,archived:false}];
const render=(props:object={})=>renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){},push(){}}}><CalendarReview classId="c" terms={[term]} selectedId="term" month="2026-12" days={[{day:'2026-12-25',is_school_day:false,note:'放假'}]} events={events} today="2026-12-04" preview {...props}/></AppRouterContext.Provider>);
test('month navigation handles leap days year boundaries and strict supported ranges',()=>{
 assert.equal(calendarMonthDays('2028-02').length,29);assert.equal(calendarMonthDays('2027-02').length,28);assert.deepEqual(calendarMonthDays('2027-13'),[]);assert.deepEqual(calendarMonthDays('1999-12'),[]);assert.deepEqual(calendarMonthDays('2101-01'),[]);
 assert.equal(shiftCalendarMonth('2026-12',1),'2027-01');assert.equal(shiftCalendarMonth('2027-01',-1),'2026-12');assert.equal(shiftCalendarMonth('2000-01',-1),null);assert.equal(shiftCalendarMonth('2100-12',1),null);
});
test('calendar puts dates in interactive month cells and preserves independently calculated cross-year countdowns',()=>{
 const html=render();assert.equal((html.match(/aria-pressed=/g)??[]).length,31);assert.match(html,/2026-12-25，放假/);assert.match(html,/跨年活動/);assert.match(html,/還有 35 天/);assert.match(html,/&lt;班級活動&gt;/);assert.match(html,/當日安排/);assert.doesNotMatch(html,/查看月份|<script/);
});
test('outside-term dates never expose school-day mutation forms, while events remain available',()=>{
 const html=render({month:'2027-02'});assert.match(html,/學期外，不設定上課日/);assert.doesNotMatch(html,/name="arrangement"/);assert.match(html,/當天新增活動/);
 assert.match(render({terms:[{...term,active:false}]}),/非使用中/);
 const disabled=render({eventsEnabled:false,events:[]});assert.doesNotMatch(disabled,/新增活動|接下來的倒數/);
});
test('long countdown lists use disclosure and term setup is not repeated for every term',()=>{
 const many=Array.from({length:20},(_,i)=>({...events[1],id:String(i),title:`活動${i}`}));const html=render({events:many});assert.match(html,/其他倒數（15）/);assert.equal((html.match(/<summary>學期設定<\/summary>/g)??[]).length,1);
});
