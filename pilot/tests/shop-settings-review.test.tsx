import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
import {shopEligibilityReasons,type ShopEligibility} from '../lib/shop-settings-review';
const require=createRequire(import.meta.url),{AppRouterContext}=require('../node_modules/next/dist/shared/lib/app-router-context.shared-runtime');
require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};};
const {ShopSettingsReview}=require('../app/workspace/shop/settings/review');
const eligible:ShopEligibility={rules_confirmed:true,term_ready:true,learning_clear:true,homework:0,passports:0,reading:0,coins:20,level:2};
const render=(props:object={})=>renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){},push(){}}}><ShopSettingsReview classId="class" initialOpen={false} initialVersion={0} rulesConfirmed students={[{id:'s',name:'學生',seat:1}]} studentId="s" eligibility={eligible} {...props}/></AppRouterContext.Provider>);
test('closed shop never claims a student can buy merely because learning requirements pass',()=>{
 const html=render();assert.match(html,/商店目前關閉/);assert.match(html,/學習條件已通過/);assert.match(html,/仍會檢查商品等級、金幣、價格與庫存/);assert.doesNotMatch(html,/可以購買所有商品|查看<\/button>/);
});
test('rules block opening but never prevent closing, and failure reasons remain explicit',()=>{
 const closed=render({rulesConfirmed:false});assert.match(closed,/<button[^>]*disabled=""[^>]*>開放商店/);
 const open=render({initialOpen:true,rulesConfirmed:false});assert.match(open,/>關閉商店</);assert.doesNotMatch(open,/<button[^>]*disabled=""[^>]*>關閉商店/);
 assert.deepEqual(shopEligibilityReasons({...eligible,homework:2,passports:1,reading:3,term_ready:false}),['尚未啟用學期','作業 2 項','護照 1 項','讀報／閱讀 3 項']);
});
