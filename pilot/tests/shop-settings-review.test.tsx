import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
const require=createRequire(import.meta.url),{AppRouterContext}=require('../node_modules/next/dist/shared/lib/app-router-context.shared-runtime');
require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};};
const {ShopOpeningControl}=require('../app/workspace/shop/opening-control'),{ShopReview}=require('../app/workspace/shop/review');
const render=(element:React.ReactNode)=>renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){},push(){}}}>{element}</AppRouterContext.Provider>);
test('shop opening is integrated with product management without student eligibility UI or a separate settings link',()=>{
 const html=render(<ShopReview classId="class" items={[]} opening={{is_open:false,version:0,rulesConfirmed:true}} preview/>);
 assert.match(html,/商品管理/);assert.match(html,/role="switch" aria-checked="false"/);assert.match(html,/商店：關閉/);assert.match(html,/新增商品/);assert.doesNotMatch(html,/學生購買條件|學生購買資格|shop\/settings|<select/);
});
test('missing reward rules prevent opening but still allow closing; unknown state is never shown as closed',()=>{
 const closed=render(<ShopOpeningControl classId="c" settings={{is_open:false,version:0,rulesConfirmed:false}}/>);assert.match(closed,/<button[^>]*disabled=""[^>]*>商店：關閉/);assert.match(closed,/先設定獎勵規則/);
 const open=render(<ShopOpeningControl classId="c" settings={{is_open:true,version:1,rulesConfirmed:false}}/>);assert.match(open,/aria-checked="true"/);assert.doesNotMatch(open,/<button[^>]*disabled/);
 const unknown=render(<ShopOpeningControl classId="c" settings={{is_open:false,version:0,rulesConfirmed:false,unavailable:true}}/>);assert.match(unknown,/商店狀態待確認/);assert.match(unknown,/重新整理/);assert.doesNotMatch(unknown,/>商店：關閉<|aria-checked="false"/);
});
