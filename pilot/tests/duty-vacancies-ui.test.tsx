import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
const require=createRequire(import.meta.url);
require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};};
const {OpenCoverList}=require('../app/workspace/duty/covers/vacancies');
test('unclaimed work is explicit in teacher console rather than disguised as no cover needed',()=>{
 const html=renderToStaticMarkup(<OpenCoverList rows={[{studentId:'a',name:'虛構學生',seat:1,jobs:['餐桶四＋拖前']}]}/>);
 assert.match(html,/等待自願代班/);assert.match(html,/餐桶四＋拖前/);assert.match(html,/1 號 虛構學生/);assert.doesNotMatch(html,/<button|已安排|確認完成/);
 assert.equal(renderToStaticMarkup(<OpenCoverList rows={[]}/>),'');
});
