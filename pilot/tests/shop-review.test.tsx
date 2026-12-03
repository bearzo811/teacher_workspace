import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
const require=createRequire(import.meta.url);
require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};};
const {AppRouterContext}=require('../node_modules/next/dist/shared/lib/app-router-context.shared-runtime');
const {ShopReview}=require('../app/workspace/shop/review'),{ProductEditor}=require('../app/workspace/shop/editor');
const render=(element:React.ReactNode)=>renderToStaticMarkup(<AppRouterContext.Provider value={{refresh:()=>{}}}>{element}</AppRouterContext.Provider>);
const base={id:'a',name:'<點歌>',icon:'🎤',kind:'privilege',description:'很長的說明'.repeat(40),price:30,min_level:2,stock:-1,archived:false,version:1};
test('catalog is compact, sorted by level then price and preserves archive and restore access',()=>{
 const html=render(<ShopReview classId="class" preview items={[{...base,id:'cheap',name:'便宜',min_level:1,price:1},{...base,id:'price',name:'高價',price:50},base,{...base,id:'old',name:'舊商品',archived:true}]}/>);
 assert.ok(html.indexOf('高價')<html.indexOf('&lt;點歌&gt;'));assert.ok(html.indexOf('&lt;點歌&gt;')<html.indexOf('便宜'));
 assert.match(html,/已移除/);assert.match(html,/復原/);assert.match(html,/不限/);assert.doesNotMatch(html,/很長的說明/);assert.equal((html.match(/scope="row"/g)??[]).length,4);
 assert.match(render(<ShopReview classId="class" items={[]} preview/>),/尚無上架商品/);
});
test('product form uses unlimited stock as a named checkbox instead of asking for magic numbers',()=>{
 const html=renderToStaticMarkup(<ProductEditor item={base} busy={false} error="" onSave={()=>{}} onCancel={()=>{}}/>);
 assert.match(html,/不限數量/);assert.match(html,/type="hidden" name="stock" value="-1"/);assert.doesNotMatch(html,/type="number"[^>]*value="-1"/);
 assert.match(html,/最低購買等級/);assert.match(html,/說明（選填）/);assert.doesNotMatch(html,/到期/);
 const limited=renderToStaticMarkup(<ProductEditor item={{...base,stock:0}} busy error="儲存失敗" onSave={()=>{}} onCancel={()=>{}}/>);assert.match(limited,/剩餘數量/);assert.match(limited,/fieldset disabled/);assert.match(limited,/role="alert"/);
});
