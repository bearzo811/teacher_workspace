import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
const require=createRequire(import.meta.url);
require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};};
const {FirstUseProgress}=require('../app/components/first-use-progress');
for(const current of [1,2,3,4] as const)test(`first-use step ${current} exposes exactly one current step without fake navigation`,()=>{
 const html=renderToStaticMarkup(<FirstUseProgress current={current}/>);
 assert.equal((html.match(/aria-current="step"/g)??[]).length,1);
 assert.equal((html.match(/data-complete="true"/g)??[]).length,current-1);
 assert.match(html,/首次使用進度/);for(const label of ['登入','建立班級','確認學期','開始使用'])assert.match(html,new RegExp(label));
 assert.equal((html.match(/<a\s/g)??[]).length,current-1);
 const locked=renderToStaticMarkup(<FirstUseProgress current={current} locked/>);
 assert.doesNotMatch(locked,/<button|<a\s/);
});
test('return to class locally or reopen the saved class from the welcome guide',()=>{
 const term=renderToStaticMarkup(<FirstUseProgress current={3} onClass={()=>{}}/>);
 assert.match(term,/<button[^>]+aria-label="返回建立班級"/);
 const welcome=renderToStaticMarkup(<FirstUseProgress current={4}/>);
 assert.match(welcome,/href="\/first-term\?review=1&amp;step=class"/);
 assert.doesNotMatch(welcome,/返回開始使用/);
});
