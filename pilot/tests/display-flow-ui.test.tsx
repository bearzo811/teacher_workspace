import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ContactView,type ContactSnapshot} from '../app/display/contact-book/view';
import {LearningView} from '../app/display/learning/view';
import {LunchView} from '../app/display/lunch/view';
import {displayNavigationItems} from '../lib/display-navigation';
import {defaultDisplaySettings} from '../lib/display-settings';
const students=[{id:'a',seat:1,name:'出席同學'},{id:'b',seat:2,name:'請假同學'}];
const data:ContactSnapshot={day:'2026-12-07',week:15,class_name:'測試',school_day:true,return_label:null,contact_exists:true,notes:'',homework_enabled:true,routines_enabled:true,students,attendance:[{student_id:'b',absent:true}],routine_checks:[],return_checks:[],assigned:[],due:[{id:'w',name:'數習',content:'一頁',contact_day:'2026-12-04'}],homework_checks:[{student_id:'a',assignment_id:'w',status:'pending'}]};
test('today homework counts only present students, pending counts handed, absent student has no write form',()=>{
 const old=process.env.PILOT_DISPLAY_HOMEWORK_SUBMIT_ENABLED;process.env.PILOT_DISPLAY_HOMEWORK_SUBMIT_ENABLED='true';
 try{
 const overview=renderToStaticMarkup(<ContactView data={data} student={null}/>);assert.match(overview,/全班已交/);assert.match(overview,/1／1/);assert.doesNotMatch(overview,/未交：請假同學/);assert.doesNotMatch(overview,/aria-label="個人完成與繳交"/);
 const selected=renderToStaticMarkup(<ContactView data={data} student="b"/>);assert.match(selected,/今天請假/);assert.doesNotMatch(selected,/aria-label="今日全班進度"/);assert.doesNotMatch(selected,/<form/);assert.doesNotMatch(selected,/白板首頁/);
 }finally{if(old===undefined)delete process.env.PILOT_DISPLAY_HOMEWORK_SUBMIT_ENABLED;else process.env.PILOT_DISPLAY_HOMEWORK_SUBMIT_ENABLED=old;}
});
test('learning is read-only even with previous completion flag; lunch uses reversible checkbox semantics',()=>{
 const html=renderToStaticMarkup(<LearningView canComplete student="a" data={{day:'2026-12-07',term:{id:'t',name:'學期',start_date:'2026-09-01',end_date:'2027-01-20',active:true},passport_enabled:true,reading_enabled:false,students,plans:[{id:'p',name:'護照',first_week:1,last_week:3}],passport_checks:[],months:[],reading_checks:[]}}/>);assert.doesNotMatch(html,/<form|<button/);
 const lunch=renderToStaticMarkup(<LunchView canComplete canToggle data={{day:'2026-12-07',school_day:true,duty_enabled:true,routines_enabled:true,students,jobs:[],checks:[{student_id:'a',task_key:'lunch_brushing',completed:true}],attendance:data.attendance}}/>);assert.match(lunch,/role="checkbox" aria-checked="true"/);assert.match(lunch,/按一下取消/);assert.doesNotMatch(lunch,/<form/);assert.match(lunch,/請假/);
});
test('landing follows visible navigation, handles hidden contact and no available pages',()=>{
 const env={PILOT_DISPLAY_CONTACT_ENABLED:'true',PILOT_DISPLAY_LEARNING_ENABLED:'true',PILOT_DISPLAY_LUNCH_ENABLED:'true'};
 assert.equal(displayNavigationItems(env,defaultDisplaySettings)[0].href,'/display/contact-book');
 assert.equal(displayNavigationItems(env,{...defaultDisplaySettings,visible_sections:['lunch']})[0].href,'/display/lunch');
 assert.deepEqual(displayNavigationItems(env,{...defaultDisplaySettings,visible_sections:[]}),[]);
 assert.deepEqual(displayNavigationItems(env,{...defaultDisplaySettings,enabled_modules:['base']}),[]);
});

test('personal homework exposes individual hand-in and only own reversible submissions can be cancelled',()=>{
 const html=renderToStaticMarkup(<ContactView data={{...data,homework_checks:[],undo_submissions:[]}} student="a" simulate/>);
 assert.match(html,/2026年12月7日（一）/);assert.match(html,/逐項繳交作業/);assert.match(html,/數習 一頁，按一下繳交/);assert.doesNotMatch(html,/今天作業都交了|我只交了一部分|登記已交（/);
 const reversible=renderToStaticMarkup(<ContactView data={{...data,undo_submissions:[{assignment_id:'w',request:'test-request'}]}} student="a" simulate/>);
 assert.match(reversible,/數習 一頁，再按取消登記/);
 const protectedHtml=renderToStaticMarkup(<ContactView data={data} student="a" simulate/>);
 assert.match(protectedHtml,/數習 一頁，已交/);assert.doesNotMatch(protectedHtml,/再按取消登記/);
});
