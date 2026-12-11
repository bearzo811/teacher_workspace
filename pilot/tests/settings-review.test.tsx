import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
import {settingsRewardLinks,type SettingsClass,type SettingsCapabilities} from '../lib/settings-review';
const require=createRequire(import.meta.url),{AppRouterContext}=require('../node_modules/next/dist/shared/lib/app-router-context.shared-runtime');require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};};const {SettingsReview}=require('../app/workspace/settings/review');
const caps:SettingsCapabilities={modules:true,roster:true,calendar:true,displays:true,exports:true,pause:true,privacy:true,workbooks:true,readingKinds:true,rewardValues:true,routineRewards:true,homeworkRewards:true,passportRewards:true,readingRewards:true,passportOverdue:true,homeworkOverdue:true};
const classroom:SettingsClass={id:'c',name:'<測試班>',enabled_modules:['homework','routines','reading','rewards'],modules_configured_at:'2026-12-04'};
const render=(props:object={})=>renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){}}}><SettingsReview classroom={classroom} students={[]} caps={caps} preview {...props}/></AppRouterContext.Provider>);
test('configured settings keep clear groups and disclosure rather than always-open configuration forms',()=>{
 const html=render();for(const label of ['班級資料','功能模組','獎勵規則','其他設定與帳號','管理學生名冊','&lt;測試班&gt;'])assert.match(html,new RegExp(label));
 assert.doesNotMatch(html,/name="modules"|name="name"|目前登入/);assert.match(html,/完成獎勵/);assert.match(html,/逾期扣點/);
});
test('optional reward links require both the selected module and available capability, with no passport obligations for other schools',()=>{
 const links=settingsRewardLinks(classroom.enabled_modules,caps);assert.ok(links.some(row=>row.href==='/workspace/rewards/homework-automation'));assert.ok(!links.some(row=>row.href.includes('passport')));
 assert.deepEqual(settingsRewardLinks(['homework'],caps),[]);
 const noOverdue={...caps,homeworkOverdue:false};assert.ok(!settingsRewardLinks(classroom.enabled_modules,noOverdue).some(row=>row.group==='overdue'));
 const html=render();assert.doesNotMatch(html,/護照完成獎勵|護照逾期扣點|href="\/workspace\//);
});
test('new class defaults to no optional selections rather than opting teachers into modules or rewards',()=>{
 const html=render({classroom:null});assert.match(html,/建立你的班級/);assert.match(html,/name="name"/);assert.ok((html.match(/type="checkbox"/g)??[]).length>0);assert.equal((html.match(/checked=""/g)??[]).length,0);assert.doesNotMatch(html,/啟用自動獎勵|開放商店/);
 const baseOnly=render({classroom:{...classroom,enabled_modules:[]}});assert.match(baseOnly,/僅使用基本功能/);assert.match(baseOnly,/未選用金幣與商店/);
});
test('capability-off settings do not expose unsupported rename module edit or optional setup links',()=>{
 const disabled=Object.fromEntries(Object.keys(caps).map(key=>[key,false])) as SettingsCapabilities;
 const html=render({caps:disabled});assert.doesNotMatch(html,/>修改班名<|>調整功能<|>學期與上課日<|>畫面與白板配對<|>公開資訊<|>沿用學期設定<|>完成獎勵</);
 assert.match(html,/獎勵設定尚未開放/);
});

test('first module setup is expanded without preselecting optional modules',()=>{
 const html=render({classroom:{...classroom,enabled_modules:[],modules_configured_at:null}});assert.ok((html.match(/type="checkbox"/g)??[]).length>0);assert.equal((html.match(/checked=""/g)??[]).length,0);
});

test('existing account action errors still surface without editing login behavior',()=>{
 assert.match(render({initialError:'登出未完成，請重試。'}),/登出未完成，請重試/);
});

test('reading kinds are configured within settings with the saved selection and version',()=>{
 const html=render({preview:false,classroom:{...classroom,reading_kinds:['reflection'],reading_kinds_version:7}});
 assert.match(html,/調整閱讀項目/);assert.match(html,/name="version" value="7"/);assert.match(html,/name="kinds" checked="" value="reflection"/);assert.doesNotMatch(html,/name="kinds" checked="" value="newspaper"/);assert.doesNotMatch(html,/href="\/workspace\/reading"/);
});

test('frequently missed configuration links are visible without opening account settings',()=>{const html=render({preview:false,caps:{...caps,learningPolicy:true,termReuse:true,publicFields:true}}),account=html.slice(html.indexOf('其他設定與帳號'));for(const path of ['/workspace/calendar/reuse','/workspace/displays/public-fields','/workspace/settings/learning-policy']){assert.ok(html.includes('href="'+path+'"'));assert.ok(!account.includes('href="'+path+'"'));}assert.match(html,/教室大屏/);assert.match(html,/請假順延與完成條件/);});

test('module settings expose one canonical choice per task group, preserving legacy aliases internally',()=>{const html=render({classroom:{...classroom,modules_configured_at:null,enabled_modules:['life_tasks','periodic_checks','routines','checklists','passport','reading']}});assert.match(html,/<input(?=[^>]*value="life_tasks")(?=[^>]*checked)[^>]*>/);assert.match(html,/<input(?=[^>]*value="periodic_checks")(?=[^>]*checked)[^>]*>/);assert.doesNotMatch(html,/name="modules" value="(?:routines|checklists|passport|reading)"/);assert.match(html,/name="modules" value="contact"/);assert.match(html,/name="modules" value="shop"/);});
