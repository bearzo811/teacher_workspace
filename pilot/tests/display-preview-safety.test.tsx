import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import React from 'react';
import {ContactView,type ContactSnapshot} from '../app/display/contact-book/view';
import type {ShopSnapshot} from '../app/display/shop/view';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};};
const {ShopView}=require('../app/display/shop/view');
const {AppRouterContext}=require('../node_modules/next/dist/shared/lib/app-router-context.shared-runtime');
test('layout preview uses real contact and shop views but never offers an enabled write button',()=>{
 const old=process.env.PILOT_DISPLAY_ROUTINES_ENABLED,hw=process.env.PILOT_DISPLAY_HOMEWORK_SUBMIT_ENABLED;
 process.env.PILOT_DISPLAY_ROUTINES_ENABLED='true';process.env.PILOT_DISPLAY_HOMEWORK_SUBMIT_ENABLED='true';
 try{
  const students=[{id:'fixture',seat:1,name:'虛構學生'}],work={id:'work',name:'數學',content:'一頁',contact_day:'2026-11-20',due_day:'2026-11-23'};
  const contact:ContactSnapshot={day:'2026-11-23',week:13,class_name:'虛構',school_day:true,return_label:null,contact_exists:true,notes:'',homework_enabled:true,routines_enabled:true,students,attendance:[],routine_checks:[],return_checks:[],assigned:[work],due:[work],homework_checks:[]};
  const shop:ShopSnapshot={class_name:'虛構',enabled:true,students,products:[{id:'item',name:'虛構商品',icon:'禮',description:'',price:2,min_level:1,stock:1,offer_version:1}],eligibility:{shop_open:true,learning_clear:true,rules_confirmed:true,coins:8,level:1,homework:0,passports:0,reading:0}};
  for(const markup of [renderToStaticMarkup(<ContactView preview data={contact} student="fixture"/>),renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){}}}><ShopView preview data={shop} student="fixture"/></AppRouterContext.Provider>)]){
   const writes=[...markup.matchAll(/<button\b[^>]*>/g)].map(m=>m[0]);
   // Direct shop actions are mounted, but preview never permits a write.
   const actionForms=[...markup.matchAll(/<form\b[^>]*>([\s\S]*?)<\/form>/g)].filter(form=>form[1].includes('name="request"'));
   const inlineWrites=[...markup.matchAll(/<button\b[^>]*data-display-write="true"[^>]*>/g)].map(m=>m[0]);assert.ok(actionForms.length+inlineWrites.length>0);for(const button of inlineWrites)assert.match(button,/disabled=""/);for(const form of actionForms)assert.match(form[1],/<button[^>]*disabled=""/);
   assert.ok(writes.length>0);
  }
 }finally{if(old===undefined)delete process.env.PILOT_DISPLAY_ROUTINES_ENABLED;else process.env.PILOT_DISPLAY_ROUTINES_ENABLED=old;if(hw===undefined)delete process.env.PILOT_DISPLAY_HOMEWORK_SUBMIT_ENABLED;else process.env.PILOT_DISPLAY_HOMEWORK_SUBMIT_ENABLED=hw;}
});

test('personal shop hides higher-level offers without changing remaining offer order or adding another student picker',()=>{
 const students=[{id:'fixture',seat:1,name:'虛構學生'}];
 const products=[1,5,2].map((level,i)=>({id:`item-${i}`,name:`商品${i}`,icon:'',description:'',price:10,min_level:level,stock:1,offer_version:1}));
 const data:ShopSnapshot={class_name:'虛構',enabled:true,students,products,eligibility:{shop_open:true,learning_clear:true,rules_confirmed:true,coins:100,level:2,homework:0,passports:0,reading:0}};
 const markup=renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){}}}><ShopView preview data={data} student="fixture"/></AppRouterContext.Provider>);
 assert.ok(markup.includes('商品0')&&markup.includes('商品2'));
 assert.ok(!markup.includes('商品1'));
 assert.ok(markup.indexOf('商品0')<markup.indexOf('商品2'));
 assert.ok(!markup.includes('選自己的座號'));
 assert.equal(data.products.length,3);
 assert.equal((markup.match(/data-display-write="true"/g)??[]).length,2);
 assert.match(markup,/購買 · 10 金幣/);
 assert.doesNotMatch(markup,/在下方選擇物品|尚待完成|aria-pressed/);
});

test('personal cards keep seat order, cap the page, and preserve scoped backpack links',()=>{
 const {PointsView}=require('../app/display/students/view');
 const data={enabled:true,rules_confirmed:true,level_base_xp:100,shop_open:false,students:Array.from({length:35},(_,i)=>({id:`s${35-i}`,seat:35-i,name:`同學${35-i}`,coin_net:-1,xp_total:0}))};
 const html=renderToStaticMarkup(<PointsView data={data} canBackpack/>);
 assert.equal((html.match(/查看背包/g)??[]).length,10);assert.ok(html.indexOf('1 號')<html.indexOf('2 號'));assert.doesNotMatch(html,/-1 金幣/);assert.match(html,/backpack\?student=s1/);assert.doesNotMatch(html,/backpack\?student=s11/);
 const off=renderToStaticMarkup(<PointsView data={data}/>);assert.doesNotMatch(off,/<a\s/);
});


test('backpack offers shop entrance only after a successful eligibility check',()=>{
 const {BackpackView}=require('../app/display/backpack/view');
 const previous=process.env.PILOT_DISPLAY_SHOP_ENABLED;process.env.PILOT_DISPLAY_SHOP_ENABLED='true';
 try{
  const data={enabled:true,students:[{id:'fixture',seat:1,name:'虛構學生'}],total:0,rewards:[]};
  const blocked=renderToStaticMarkup(<BackpackView data={data} student="fixture" params={{notice:'shop-unavailable'}}/>);
  assert.doesNotMatch(blocked,/href="[^"]*\/shop/);assert.match(blocked,/商店暫時未開放/);
  const allowed=renderToStaticMarkup(<BackpackView canShop data={data} student="fixture"/>);
  assert.match(allowed,/href="\/display\/shop\?student=fixture"/);
 }finally{if(previous===undefined)delete process.env.PILOT_DISPLAY_SHOP_ENABLED;else process.env.PILOT_DISPLAY_SHOP_ENABLED=previous;}
});


test('shop lists only affordable, in-stock offers and keeps their original order',()=>{
 const data:ShopSnapshot={class_name:'虛構',enabled:true,students:[{id:'fixture',seat:1,name:'虛構學生'}],products:[
  {id:'a',name:'可買甲',icon:'',description:'',price:10,min_level:1,stock:-1,offer_version:1},
  {id:'b',name:'太貴商品',icon:'',description:'',price:11,min_level:1,stock:5,offer_version:1},
  {id:'c',name:'缺貨商品',icon:'',description:'',price:0,min_level:1,stock:0,offer_version:1},
  {id:'d',name:'可買乙',icon:'',description:'',price:0,min_level:1,stock:1,offer_version:1}],eligibility:{shop_open:true,learning_clear:true,rules_confirmed:true,coins:10,level:1,homework:0,passports:0,reading:0}};
 const render=(value:ShopSnapshot)=>renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){}}}><ShopView preview data={value} student="fixture"/></AppRouterContext.Provider>);
 const html=render(data);assert.match(html,/可買甲/);assert.match(html,/可買乙/);assert.doesNotMatch(html,/太貴商品|缺貨商品/);assert.ok(html.indexOf('可買甲')<html.indexOf('可買乙'));
 const empty=render({...data,products:data.products.slice(1,3)});assert.match(empty,/目前沒有可以購買的商品/);assert.doesNotMatch(empty,/data-display-write/);
});


test('backpack applies directly beneath each reward and keeps explanation with the card',()=>{
 const {BackpackView}=require('../app/display/backpack/view');
 const data={enabled:true,students:[{id:'fixture',seat:1,name:'虛構學生'}],total:3,rewards:[
  {id:'a',item_name:'虛構獎品甲',item_icon:'',description:'完整獎品說明',status:'available',version:1},
  {id:'b',item_name:'虛構獎品乙',item_icon:'',description:'等老師核銷',status:'requested',version:2},
  {id:'c',item_name:'已使用獎品',item_icon:'',description:'不顯示',status:'redeemed',version:3}]};
 const html=renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){}}}><BackpackView preview data={data} student="fixture"/></AppRouterContext.Provider>);
 const cards=html.slice(html.indexOf('aria-label="物品清單"'),html.indexOf('aria-label="下方物品操作區"'));
 const dock=html.slice(html.indexOf('aria-label="下方物品操作區"'));
 assert.match(cards,/<p>完整獎品說明/);assert.doesNotMatch(cards,/>可使用<|>物品說明</);assert.match(cards,/待老師核銷/);
 assert.match(dock,/申請使用/);assert.match(dock,/請等老師確認/);
 assert.equal((html.match(/data-display-write="true"/g)??[]).length,1);
 assert.doesNotMatch(html,/aria-pressed|在下方選擇物品|已使用獎品/);
 assert.doesNotMatch(dock,/<summary>|完整獎品說明/);
});
