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
 assert.match(open,/加入今天的作業/);
 assert.ok(open.includes('/first-term?review=1'));
 assert.ok(renderToStaticMarkup(<WelcomeGuide classId="demo" preview initialOpen/>).includes('/demo/start?review=1'));
 assert.ok(!closed.includes('/first-term'));assert.match(open,/href="\/workspace\/contact-book"/);
 assert.doesNotMatch(open,/role="dialog"|aria-modal|<input/);
 assert.doesNotMatch(open.replace(/<ol[^>]*aria-label="首次使用進度"[\s\S]*?<\/ol>/,''),/已完成/); // Only login and class setup may be marked complete.
 const unavailable=renderToStaticMarkup(<WelcomeGuide classId="a" initialOpen displayReady={false}/>);
 assert.doesNotMatch(unavailable,/href="\/workspace\/displays"/);
});
