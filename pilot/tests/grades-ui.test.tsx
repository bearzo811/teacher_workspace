import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
import {emptyGrades,gradeRank,acknowledgeGradeSave} from '../lib/grades';
const require=createRequire(import.meta.url);
require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};};
const {GradesEditor}=require('../app/workspace/grades/editor');
test('grade entry starts with an actionable empty state rather than an empty student matrix',()=>{
 const html=renderToStaticMarkup(<GradesEditor preview classId="fixture" termId="fixture" termName="虛構學期" initial={[{id:'book',name:'國語',version:1,archived:false,document:emptyGrades()}]} students={[{id:'student',seat:1,name:'虛構學生'}]}/>);
 assert.match(html,/新增第一張考卷/);assert.doesNotMatch(html,/<table|新增／編輯考卷/);
 assert.match(html,/aria-label="科目"/);assert.match(html,/aria-label="階段"/);
});
test('quiz matrix retains accessible score names and aligned seat/name tracks after the layout change',()=>{
 const doc=emptyGrades();doc.exams.push({id:'exam',name:'小考甲',range:'U1',phase:'one',weight:1,archived:false});
 const html=renderToStaticMarkup(<GradesEditor preview classId="fixture" termId="fixture" termName="虛構學期" initial={[{id:'book',name:'國語',version:1,archived:false,document:doc}]} students={[{id:'student',seat:1,name:'虛構學生'}]}/>);
 assert.match(html,/1號虛構學生 小考甲成績/);assert.match(html,/class="studentLabel"/);assert.match(html,/小考平均/);assert.match(html,/編輯考卷/);assert.doesNotMatch(html,/新增第一張考卷/);
});

test('autosave replaces manual save and semester has its own view',()=>{
 const html=renderToStaticMarkup(<GradesEditor preview classId="fixture" termId="fixture" termName="虛構學期" initial={[{id:'book',name:'國語',version:1,archived:false,document:emptyGrades()}]} students={[]}/>);
 assert.match(html,/變更會自動儲存/);assert.match(html,/>總學期<\/button>/);assert.doesNotMatch(html,/>儲存成績<\/button>/);
});
test('ranking shares displayed ties, skips places and excludes missing scores',()=>{
 const rows=[{id:'a',score:90},{id:'b',score:80.001},{id:'c',score:80.002},{id:'d',score:70},{id:'e',score:null}];
 assert.deepEqual(rows.map(r=>gradeRank(rows,r.id)),[1,2,2,4,null]);
});

test('in-flight save acknowledgement advances version without overwriting newer edits',()=>{
 const sent={id:'book',name:'國語',version:1,archived:false,document:emptyGrades()};
 const current=structuredClone(sent);current.document.marks.student={one:{exam:88}};
 const acknowledged=acknowledgeGradeSave(current,sent,2,true);
 assert.equal(acknowledged.version,2);assert.equal(acknowledged.document.marks.student.one?.exam,88);
 assert.equal(acknowledgeGradeSave(current,sent,2,false).document.marks.student,undefined);
 assert.equal(current.version,1);
});

test('below-60 input has emphasis and an accessible warning without marking blank or 60',()=>{
 const doc=emptyGrades();doc.exams.push({id:'exam',name:'小考甲',range:'U1',phase:'one',weight:1,archived:false});doc.scores.exam={a:59.99,b:60};
 const html=renderToStaticMarkup(<GradesEditor preview classId="fixture" termId="fixture" termName="虛構學期" initial={[{id:'book',name:'國語',version:1,archived:false,document:doc}]} students={[{id:'a',seat:1,name:'虛構甲'},{id:'b',seat:2,name:'虛構乙'},{id:'c',seat:3,name:'虛構丙'}]}/>);
 assert.match(html,/<input class="lowScore" aria-describedby="[^"]+"[^>]+value="59.99"/);
 assert.doesNotMatch(html,/<input class="lowScore"[^>]+value="60"/);assert.doesNotMatch(html,/<input class="lowScore"[^>]+value=""/);
});
