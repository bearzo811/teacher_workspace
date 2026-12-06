import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
import {defaultRewardRules,validRewardRules} from '../lib/reward-rules';
import {groupRulePatch,rewardGroups,visibleRewardGroups} from '../lib/reward-settings';
const require=createRequire(import.meta.url),{AppRouterContext}=require('../node_modules/next/dist/shared/lib/app-router-context.shared-runtime');
require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};};
const {RuleSection}=require('../app/workspace/rewards/rules/section');
const render=(props:object={})=>renderToStaticMarkup(<AppRouterContext.Provider value={{refresh(){}}}><RuleSection id="routine" classId="c" version={2} rules={defaultRewardRules} enabled={false} preview {...props}/></AppRouterContext.Provider>);
test('module and capability filters omit unused school features',()=>{
 const flags=Object.fromEntries(rewardGroups.filter(g=>'flag'in g).map(g=>['flag'in g?g.flag:'',true]));
 assert.deepEqual(visibleRewardGroups(['homework','rewards'],flags).map(g=>g.id),['homework','homework-overdue','level']);
 assert.deepEqual(visibleRewardGroups(['homework','rewards'],{}).map(g=>g.id),['level']);
});
test('section patch cannot overwrite unrelated amounts or bypass full rule validation',()=>{
 const patch=groupRulePatch('homework',{homework_on_time_coins:4,homework_late_coins:2,routine_xp:900});
 assert.deepEqual(patch,{homework_on_time_coins:4,homework_late_coins:2});assert.equal(groupRulePatch('homework',{homework_on_time_coins:2}),null);assert.equal(groupRulePatch('invented',{}),null);
 assert.equal(validRewardRules({...defaultRewardRules,...patch}),true);assert.equal(validRewardRules({...defaultRewardRules,passport_tuesday_coins:99}),false);
});
test('switch changes are disclosed separately from numeric save and never default enabled',()=>{
 const html=render();assert.match(html,/未啟用/);assert.match(html,/儲存數值/);assert.match(html,/調整開關/);assert.doesNotMatch(html,/name="enabled"|type="checkbox"|checked=""/);
 assert.match(render({enabled:true}),/已啟用/);
});
test('XP belongs to routine only and passport weekday fields are in a disclosure',()=>{
 assert.match(render(),/name="routine_xp"/);const html=render({id:'passport'});assert.match(html,/<details><summary>調整週一到週五金幣/);assert.equal((html.match(/type="number"/g)??[]).length,5);assert.doesNotMatch(html,/name="routine_xp"/);
});
test('reading only shows selected kinds while substitute links to its existing workflow',()=>{
 const html=render({id:'reading',readingKinds:['reflection']});assert.match(html,/name="reading_reflection_coins"/);assert.doesNotMatch(html,/name="reading_newspaper_coins"/);
 const cover=render({id:'substitute'});assert.match(cover,/前往自動代班設定/);assert.doesNotMatch(cover,/調整開關/);
});
