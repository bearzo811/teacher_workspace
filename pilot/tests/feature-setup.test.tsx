import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
import {nextSetupKey,setupFormValues,maximumPassportWeek,featureSetupUrl,featurePreviewUrl,withSetupContext} from '../lib/feature-setup';
import {demoSetupFacts,applyDemoSetup,validDemoSetup} from '../lib/demo-setup';
import {parseDemoClassroom} from '../lib/demo-classroom';
const require=createRequire(import.meta.url),{AppRouterContext}=require('../node_modules/next/dist/shared/lib/app-router-context.shared-runtime');require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};};const {FeatureSetupReview}=require('../app/workspace/features/setup/review');
const room={name:'示範',students:['甲','乙'],modules:['base','homework']};const facts=demoSetupFacts(room);
const data=(entries:Record<string,string>)=>{const form=new FormData();for(const [key,value]of Object.entries(entries))form.set(key,value);return form;};
test('one shared term advances several modules, while homework alone still needs a workbook',()=>{
 assert.equal(nextSetupKey('homework',facts),'term');const setup=applyDemoSetup(undefined,'term',{name:'學期',start:'2026-09-01',end:'2027-01-20'}),next=demoSetupFacts({...room,setup});assert.equal(nextSetupKey('reading',next),null);assert.equal(nextSetupKey('routines',next),null);assert.equal(nextSetupKey('homework',next),'workbook');const complete=applyDemoSetup(setup,'workbook',{name:'國習',subject:'國語'});assert.equal(nextSetupKey('homework',demoSetupFacts({...room,setup:complete})),null);
 assert.equal(parseDemoClassroom(JSON.stringify({...room,setup:complete}))?.setup?.workbooks?.[0].name,'國習');
});
test('date and week validation uses actual term limits; missing confirmation cannot save rules',()=>{
 assert.equal(setupFormValues('term',data({name:'學期',start:'2026-12-07',end:'2026-09-01'})),null);assert.equal(setupFormValues('term',data({name:'學期',start:'2026-09-02',end:'2027-01-19'}))?.start,'2026-09-02');const term={id:'t',name:'短學期',active:true,start_date:'2026-12-07',end_date:'2026-12-18'};assert.equal(maximumPassportWeek(term),2);assert.equal(setupFormValues('passport',data({name:'檢核',first:'1',last:'3'}),2),null);assert.equal(setupFormValues('rules',new FormData()),null);
});
test('malformed browser data cannot falsely mark prerequisites complete',()=>{for(const input of [{term:{name:12,start:'bad',end:'bad'}},{workbooks:[null]},{passports:[{name:'x',first:9,last:2}]},{rulesConfirmed:'yes'}])assert.equal(validDemoSetup(input),false);});
test('navigation preserves setup context and points ready features to their own preview',()=>{assert.equal(featureSetupUrl('homework',true),'/demo/features/setup?feature=homework');assert.equal(featurePreviewUrl('/workspace/homework'),'/demo/homework');assert.equal(withSetupContext('/workspace/duty?mode=settings#jobs','duty'),'/workspace/duty?mode=settings&setup=duty#jobs');});
test('focused setup exposes only the current task and has an explicit route back',()=>{
 const render=(feature:string,steps:object)=>renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){}}}><FeatureSetupReview feature={feature} facts={steps} term={null} preview/></AppRouterContext.Provider>);
 const term=render('homework',facts);assert.match(term,/學期名稱/);assert.match(term,/開始日/);assert.doesNotMatch(term,/簿本名稱|檢核名稱/);assert.match(term,/回到工作台/);assert.match(term,/disabled=""/);
 const book=render('homework',{...facts,term:true});assert.match(book,/簿本名稱/);assert.doesNotMatch(book,/學期名稱/);const complete=render('homework',{...facts,term:true,workbook:true});assert.match(complete,/已準備好/);assert.match(complete,/href="\/demo\/homework"/);
});
test('turning on rules is a distinct explicit step; prerequisites persist without enabling any automation',()=>{
 const setup=applyDemoSetup(undefined,'rules',{confirm:'yes'});assert.deepEqual(setup,{rulesConfirmed:true});assert.equal('shopOpen' in setup,false);assert.equal('autoRewards' in setup,false);assert.equal(demoSetupFacts({...room,setup}).rules,true);assert.equal(demoSetupFacts({...room,setup}).term,false);
});

test('basic contact preview keeps dated notes independently from setup and rejects malformed storage',()=>{
 const value={...room,contacts:{'2026-12-06':'帶水壺'}};assert.equal(parseDemoClassroom(JSON.stringify(value))?.contacts?.['2026-12-06'],'帶水壺');assert.equal(featurePreviewUrl('/workspace/contact-book'),'/demo/contact-basic');for(const contacts of [{'2026-02-30':'x'},{'2026-12-06':99},[]])assert.equal(parseDemoClassroom(JSON.stringify({...room,contacts})),null);
});

test('contact assignment setup asks only for missing term and workbook and returns to the chosen day',async()=>{
 const {nextContactAssignmentSetup,contactAssignmentSetupUrl,contactAssignmentResumeUrl}=await import('../lib/feature-setup');assert.equal(nextContactAssignmentSetup(facts),'term');assert.equal(nextContactAssignmentSetup({...facts,term:true}),'workbook');assert.equal(nextContactAssignmentSetup({...facts,term:true,workbook:true}),null);
 assert.equal(contactAssignmentSetupUrl('2026-12-04',true),'/demo/features/setup?feature=contact&task=assignment&day=2026-12-04');assert.equal(contactAssignmentResumeUrl('2026-12-04',true),'/demo/contact-basic?day=2026-12-04&add=1');
 const html=renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){}}}><FeatureSetupReview feature="contact" facts={facts} term={null} contactAssignmentDay="2026-12-04" preview/></AppRouterContext.Provider>);assert.match(html,/學期名稱/);assert.match(html,/返回聯絡簿/);assert.doesNotMatch(html,/啟用作業檢核/);
});
test('preview authored work is date-scoped and malformed entries are rejected',()=>{
 const assignments={'2026-12-04':[{id:'one',book:'國語／國習',content:'12-15',removed:false}]};assert.equal(parseDemoClassroom(JSON.stringify({...room,assignments}))?.assignments?.['2026-12-04'][0].content,'12-15');assert.equal(parseDemoClassroom(JSON.stringify({...room,assignments:{'bad':assignments['2026-12-04']}})),null);
});
