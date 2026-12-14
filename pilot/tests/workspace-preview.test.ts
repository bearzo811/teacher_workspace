import test from 'node:test';
import assert from 'node:assert/strict';
import {counts,fixture,transition} from '../app/demo/workspace/model';
test('workspace preview failure preserves both the pending count and teacher decision for retry',()=>{
 let tasks=fixture('failure');const id=tasks[0].id;
 tasks=transition(tasks,id,'correction');tasks=transition(tasks,id,'start');tasks=transition(tasks,id,'failure');
 assert.equal(tasks[0].decision,'correction');assert.equal(tasks[0].phase,'error');assert.equal(counts(tasks).all,5);
 tasks=transition(tasks,id,'start');tasks=transition(tasks,id,'success');
 assert.equal(tasks[0].decision,'correction');assert.equal(tasks[0].phase,'done');assert.equal(counts(tasks).homework,2);assert.equal(counts(tasks).all,4);
});
test('workspace preview only completes a started request and ignores repeat completion',()=>{
 const original=fixture('normal'),id=original[0].id;
 assert.deepEqual(transition(original,id,'success'),original);
 const complete=transition(transition(original,id,'start'),id,'success');
 assert.deepEqual(transition(complete,id,'success'),complete);assert.deepEqual(transition(complete,id,'start'),complete);
 assert.equal(counts(complete).all,4);
});
test('empty and long scenarios are explicit synthetic data with stable unique task identities',()=>{
 assert.equal(counts(fixture('empty')).all,0);const long=fixture('long');assert.equal(long.length,30);assert.equal(new Set(long.map(t=>t.id)).size,30);assert.ok(long.every(t=>t.student.startsWith('示範學生')));
});
test('calm preview retains review controls and routes its shortcuts away from real class data',async()=>{
 const {createRequire}=await import('node:module');const require=createRequire(import.meta.url);
 require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({root:'root'},{get:(_,key)=>String(key)})};};
 const React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{WorkspacePreview}=require('../app/demo/workspace/view');
 const calm=renderToStaticMarkup(React.createElement(WorkspacePreview,{appearance:'calm'}));
 for(const label of ['舒適版預覽','全部為虛構資料','比較原配色','儲存檢查結果','需要訂正','我已確認這一份獎品已使用'])assert.ok(calm.includes(label));
 assert.doesNotMatch(calm,/href="\/workspace/);assert.match(calm,/href="\/demo\/contact-basic"/);
 const original=renderToStaticMarkup(React.createElement(WorkspacePreview));assert.match(original,/href="\/workspace\/contact-book"/);assert.ok(!original.includes('舒適版預覽'));
});
