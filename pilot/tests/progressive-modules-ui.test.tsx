import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
import {parseRosterNames} from '../lib/roster-paste';
const require=createRequire(import.meta.url),{AppRouterContext}=require('../node_modules/next/dist/shared/lib/app-router-context.shared-runtime');require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};};
const {FeaturesReview}=require('../app/workspace/features/review');
const facts={roster:false,term:false,workbook:false,passport:false,duty:false,rules:false};
const render=(props:object={})=>renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){}}}><FeaturesReview classId="c" selected={['contact']} facts={facts} preview {...props}/></AppRouterContext.Provider>);
test('feature discovery shows only essential dependencies, with readable text statuses and a ready basic contact',()=>{const html=render();assert.match(html,/聯絡簿/);assert.match(html,/可使用/);assert.match(html,/未加入/);assert.match(html,/一起加入：金幣獎勵、學生背包/);assert.doesNotMatch(html,/disabled=""/);});
test('selected but incomplete feature shows the next concrete setup action; ready feature opens directly',()=>{
 const incomplete=render({selected:['contact','homework'],focus:'homework'});assert.match(incomplete,/設定中/);assert.match(incomplete,/加入學生名單/);assert.doesNotMatch(incomplete,/每週檢核/);
 const complete=render({selected:['contact','homework'],focus:'homework',facts:{...facts,roster:true,term:true,workbook:true}});assert.match(complete,/開始使用/);assert.doesNotMatch(complete,/設定中|前往設定/);
});
test('paste accepts plain names or numbered Excel columns, rejects ambiguous and oversized input',()=>{
 assert.deepEqual(parseRosterNames('甲\n乙'),['甲','乙']);assert.deepEqual(parseRosterNames('1\t甲\r\n2\t乙'),['甲','乙']);assert.equal(parseRosterNames(''),null);assert.equal(parseRosterNames('科目\t姓名'),null);assert.equal(parseRosterNames(Array(36).fill('甲').join('\n')),null);
});
test('initial setup asks for class name and roster together, without optional feature checklist',()=>{
 const {SettingsReview}=require('../app/workspace/settings/review');const html=renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){}}}><SettingsReview classroom={null} students={[]} caps={{modules:true}} progressive preview/></AppRouterContext.Provider>);assert.match(html,/班級名稱/);assert.doesNotMatch(html,/name="modules"/);assert.match(html,/學生名單/);assert.match(html,/下一步：確認學期/);assert.match(html,/返回登入/);assert.doesNotMatch(html,/上一步/);assert.doesNotMatch(html,/開始寫聯絡簿|全部介面預覽/);
});
test('new base workspace keeps roster management under settings',()=>{
 const {workspaceNavigation}=require('../lib/workspace-navigation');assert.deepEqual(workspaceNavigation(['base'],{}).map((row:{label:string})=>row.label),['今日工作台','班級與功能設定']);
 const {changeFeature,featureState}=require('../lib/module-catalog');assert.deepEqual(changeFeature(['base'],'duty',true),['base','duty']);assert.equal(featureState('contact',['base'],facts),'not_added');
});
test('demo restoration validates classroom data and retains only known selected features',()=>{
 const {parseDemoClassroom}=require('../lib/demo-classroom');assert.equal(parseDemoClassroom('{broken'),null);assert.equal(parseDemoClassroom(JSON.stringify({name:'班級',students:[],modules:['base']})),null);assert.equal(parseDemoClassroom(JSON.stringify({name:'班級',students:['甲'],modules:['unknown']})),null);
 assert.deepEqual(parseDemoClassroom(JSON.stringify({name:'班級',students:['甲','乙'],modules:['base','homework']})),{name:'班級',students:['甲','乙'],modules:['homework','base']});
 const html=render();assert.match(html,/href="\/demo\/home"/);assert.match(html,/回到工作台/);
});

 test('progressive workspace exposes features in the sidebar rather than a separate discovery step',()=>{
 const {progressiveWorkspaceNavigation}=require('../lib/workspace-navigation');const flags=Object.fromEntries(['CONTACT_BOOK','HOMEWORK_CHECKS','WORKBOOKS','CALENDAR','READING'].map(name=>[`PILOT_${name}_ENABLED`,'true']));const items=progressiveWorkspaceNavigation(['base','contact'],flags,{...facts,roster:true});assert.equal(items.find((row:any)=>row.label==='聯絡簿').href,'/workspace/contact-book');const homework=items.find((row:any)=>row.label==='作業繳交');assert.equal(homework.inactive,true);assert.equal(homework.href,'/workspace/features/setup?feature=homework');assert.equal(items.some((row:any)=>row.label==='班級商店'),false);assert.equal(items.some((row:any)=>row.href==='/workspace/debts'),false);assert.equal(items.some((row:any)=>row.label==='學生名冊'),false);
 });

test('daily teaching work precedes grades and life work precedes occasional tools',()=>{
 const {workspaceNavigation}=require('../lib/workspace-navigation');const flags=Object.fromEntries(['CONTACT_BOOK','HOMEWORK_CHECKS','CUSTOM_TASKS','GRADES','ATTENDANCE','TEACHER_TOOLS','DUTY_PLANNER','CALENDAR'].map(name=>[`PILOT_${name}_ENABLED`,'true']));const items=workspaceNavigation(['base','contact','homework','periodic_checks','life_tasks','duty','notes','seating','collections'],flags),labels=items.map((i:any)=>i.label);
 assert.deepEqual(items.filter((i:any)=>i.group==='learning').map((i:any)=>i.label),['聯絡簿','作業繳交','定期檢核','待完成清單','成績登記']);assert.ok(labels.indexOf('出缺席')<labels.indexOf('收件清單'));assert.ok(labels.includes('備忘錄'));assert.ok(!labels.includes('學習進度'));
});
