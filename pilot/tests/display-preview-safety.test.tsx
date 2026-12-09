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
   // The shop's GET-only student picker is deliberately usable; all write forms use disabled Submit buttons.
   const actionForms=[...markup.matchAll(/<form\b[^>]*>([\s\S]*?)<\/form>/g)].filter(form=>form[1].includes('name="request"'));
   const inlineWrites=[...markup.matchAll(/<button\b[^>]*data-display-write="true"[^>]*>/g)].map(m=>m[0]);assert.ok(actionForms.length+inlineWrites.length>0);for(const button of inlineWrites)assert.match(button,/disabled=""/);for(const form of actionForms)assert.match(form[1],/<button[^>]*disabled=""/);
   assert.ok(writes.length>0);
  }
 }finally{if(old===undefined)delete process.env.PILOT_DISPLAY_ROUTINES_ENABLED;else process.env.PILOT_DISPLAY_ROUTINES_ENABLED=old;if(hw===undefined)delete process.env.PILOT_DISPLAY_HOMEWORK_SUBMIT_ENABLED;else process.env.PILOT_DISPLAY_HOMEWORK_SUBMIT_ENABLED=hw;}
});
