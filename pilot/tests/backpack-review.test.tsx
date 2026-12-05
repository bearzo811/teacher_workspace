import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
import {reviewActions,rewardMatches,type BackpackReward} from '../lib/backpack-review';
const require=createRequire(import.meta.url);
const {AppRouterContext}=require('../node_modules/next/dist/shared/lib/app-router-context.shared-runtime');
require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};};
const {BackpackReview}=require('../app/workspace/backpacks/review');
const student={id:'s1',name:'<示範學生>',seat:1};
const base:BackpackReward={id:'reward-01',student_id:'s1',item_name:'點歌一次',item_icon:'🎤',description:'不應常駐的大段說明',source:'gift',price_paid:0,status:'requested',version:1,created_at:'2026-12-01'};
const render=(props:object)=>renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){},push(){}}}><BackpackReview classId="class" students={[student]} items={[]} records={[base]} counts={{requested:1,available:0,history:0}} total={1} {...props}/></AppRouterContext.Provider>);
test('backpack default is a compact class-wide pending table, with direct redemption and return, not dropdown actions',()=>{
 const html=render({});assert.match(html,/待核銷（1）/);assert.match(html,/&lt;示範學生&gt;/);assert.match(html,/>核銷</);assert.match(html,/>退回</);assert.match(html,/<summary>更多/);assert.doesNotMatch(html,/不應常駐的大段說明|name="action"|贈送原因/);assert.equal((html.match(/<tbody>/g)??[]).length,1);
 const detail=render({selectedReward:{id:base.id,item_name:base.item_name,description:'取得時的獎品說明'},history:[]});assert.match(detail,/取得時的獎品說明/);
});
test('individual units keep unique record links even if the reward has the same name',()=>{
 const html=render({records:[base,{...base,id:'reward-02'}],total:2});assert.match(html,/reward=reward-01/);assert.match(html,/reward=reward-02/);assert.equal((html.match(/scope="row"/g)??[]).length,2);
});
test('purchase fulfillment flag and inactive students prevent controls without hiding records',()=>{
 assert.deepEqual(reviewActions({...base,source:'purchase'},student,false),[]);
 assert.deepEqual(reviewActions(base,{...student,deleted_at:'2026-12-01'},true),[]);
 assert.deepEqual(reviewActions({...base,source:'purchase'},student,true),['redeem','return']);
 const html=render({students:[{...student,deleted_at:'2026-12-01'}]});assert.match(html,/點歌一次/);assert.doesNotMatch(html,/>核銷<|>退回</);
});
test('terminal rewards are history-only and empty tabs explain their state',()=>{
 for(const state of ['redeemed','revoked'] as const){assert.equal(rewardMatches({...base,status:state},'history'),true);assert.deepEqual(reviewActions({...base,status:state},student,true),[]);}
 assert.match(render({records:[],total:0}),/目前沒有待核銷獎品/);assert.match(render({records:[],filter:'available',total:0}),/目前沒有背包物品/);
});

test('inventory uses backpack wording and never offers teacher use requests for gifts or purchases',()=>{
 for(const source of ['gift','purchase'] as const){
 const reward={...base,source,status:'available' as const};const html=render({records:[reward],filter:'available',purchased:true});
 assert.match(html,/背包物品/);assert.doesNotMatch(html,/>代登使用<|>代登使用申請</);
 assert.deepEqual(reviewActions(reward,student,true),source==='gift'?['revoke']:[]);
 }
});

test('selected item history renders immediately after its row instead of below the entire inventory',()=>{
 const html=render({records:[base,{...base,id:'reward-02',item_name:'第二份獎品'}],selectedReward:{id:base.id,item_name:base.item_name},history:[{id:'event',action:'gift',note:'紀錄內容',created_at:'2026-12-01',version:1}]});
 assert.ok(html.indexOf('獎品操作紀錄')>html.indexOf('點歌一次'));assert.ok(html.indexOf('獎品操作紀錄')<html.indexOf('第二份獎品'));assert.match(html,/收起紀錄/);
});
test('whole-class inventory groups students by seat in the preview as in the server-paginated list',()=>{
 const html=render({preview:true,filter:'available',students:[{id:'s2',seat:2,name:'學生二'},{id:'s1',seat:1,name:'學生一'}],records:[{...base,id:'r2',student_id:'s2',status:'available',item_name:'第二位物品'},{...base,id:'r1',student_id:'s1',status:'available',item_name:'第一位物品'}]});
 assert.ok(html.indexOf('第一位物品')<html.indexOf('第二位物品'));
});
