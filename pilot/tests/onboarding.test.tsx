import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
import {welcomeActions,welcomeStorageKey} from '../lib/onboarding';
const require=createRequire(import.meta.url);
require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};};
const {WelcomeGuide}=require('../app/workspace/onboarding/welcome');
test('welcome persistence is scoped by class and separates fictional previews',()=>{
 assert.notEqual(welcomeStorageKey('a'),welcomeStorageKey('b'));
 assert.notEqual(welcomeStorageKey('a'),welcomeStorageKey('a',true));
});
test('guidance links real actions, respects closed display capability and never enables rewards',()=>{
 assert.equal(welcomeActions().contact,'/workspace/contact-book');
 assert.equal(welcomeActions({preview:true}).contact,'/demo/contact-basic');
 assert.equal(welcomeActions({contactEnabled:false}).contact,'/workspace/features/setup?feature=contact');
 assert.equal(welcomeActions({contactEnabled:false,progressive:false}).contact,'/workspace/settings');
 assert.equal(welcomeActions({displayReady:false}).display,null);
 assert.doesNotMatch(JSON.stringify(welcomeActions()),/purchase|enable|reward/);
});
test('existing users are not interrupted, open welcome has one main action and no fake completion',()=>{
 const closed=renderToStaticMarkup(<WelcomeGuide classId="a"/>);
 assert.match(closed,/操作提示/);assert.doesNotMatch(closed,/<ol|寫一則叮嚀/);
 const open=renderToStaticMarkup(<WelcomeGuide classId="a" initialOpen/>);
 assert.equal((open.match(/<li>/g)??[]).length,0);
 assert.match(open,/<dialog/);assert.match(open,/開始寫聯絡簿/);
 assert.ok(open.includes('/first-term?review=1'));
 assert.ok(renderToStaticMarkup(<WelcomeGuide classId="demo" preview initialOpen/>).includes('/demo/start?review=1'));
 assert.ok(!closed.includes('/first-term'));assert.match(open,/href="\/workspace\/contact-book\?tour=1"/);
 assert.doesNotMatch(open,/role="dialog"|aria-modal|<input/);
 assert.doesNotMatch(open.replace(/<ol[^>]*aria-label="首次使用進度"[\s\S]*?<\/ol>/,''),/已完成/); // Only login and class setup may be marked complete.
 const unavailable=renderToStaticMarkup(<WelcomeGuide classId="a" initialOpen displayReady={false}/>);
 assert.doesNotMatch(unavailable,/href="\/workspace\/displays"/);
});
const {ContactGuide}=require('../app/workspace/onboarding/contact-guide');
test('contact guidance uses saved work, skips unavailable tasks and never opens a board for another date',()=>{
 const view=(count:number,notes=false,writable=true,canAdd=true,enabled=true)=>renderToStaticMarkup(
  <ContactGuide enabled={enabled} count={count} notes={notes} writable={writable} canAdd={canAdd} today={false} display><div>原本表單</div></ContactGuide>);
 assert.match(view(0),/加入第一份作業/);
 assert.match(view(1),/再加一份作業/);
 assert.match(view(2),/寫一則叮嚀/);
 assert.match(view(0,false,true,false),/寫一則叮嚀/);
 assert.match(view(0,false,false),/選擇上課日/);
 assert.match(view(2,true),/完成，回工作台/);
 assert.doesNotMatch(view(2,true),/display\/open/);
 assert.doesNotMatch(view(0,false,true,true,false),/引導|data-stage/);
});

test('today guide offers the teacher display through its existing POST action only when enabled',()=>{
 const view=(display:boolean)=>renderToStaticMarkup(<ContactGuide enabled count={2} notes writable canAdd today display={display}><div/></ContactGuide>);
 assert.match(view(true),/action="\/display\/open" method="post"/);
 assert.doesNotMatch(view(false),/display\/open/);
});

const {AssignmentPanel,AddPanel}=require('../app/workspace/contact-book/add-panel');
test('assignment fields stay open with one submit, collections still toggle',()=>{
 const form=renderToStaticMarkup(<AssignmentPanel><form><button>加入作業</button></form></AssignmentPanel>);
 assert.ok(form.includes('data-guide-add')&&form.includes('加入作業'));
 assert.doesNotMatch(form,/summary|details|新增作業/);
 assert.match(renderToStaticMarkup(<AddPanel summary="＋ 新增收件" initialOpen={false}>收件</AddPanel>),/<summary>＋ 新增收件/);
});
