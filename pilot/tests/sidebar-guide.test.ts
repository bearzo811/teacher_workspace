import test from 'node:test';
import assert from 'node:assert/strict';
import {sidebarItems,type WorkspaceNav} from '../lib/workspace-navigation';

const items:WorkspaceNav[]=[
 {group:'daily',href:'/workspace/today',label:'今日工作台'},
 {group:'learning',href:'/workspace/contact-book',label:'聯絡簿'},
 {group:'learning',href:'/workspace/features/setup?feature=homework',label:'作業繳交',setup:true},
 {group:'life',href:'/workspace/features/setup?feature=duty',label:'值日與代班',inactive:true},
 {group:'learning',href:'/workspace/grades',label:'成績登記'},
];
test('guide hides even pinned tools and setup links',()=>{
 const visible=sidebarItems(items,true,['/workspace/grades']);
 assert.deepEqual(visible.map(i=>i.label),['今日工作台','聯絡簿']);
 assert.ok(visible.every(i=>i.group==='daily'));
});
test('leaving guide restores in-progress setup and chosen tools only',()=>{
 assert.deepEqual(sidebarItems(items,false,[]),items.slice(0,3));
 assert.deepEqual(sidebarItems(items,false,['/workspace/grades']),[...items.slice(0,3),items[4]]);
});

import {progressiveWorkspaceNavigation} from '../lib/workspace-navigation';
test('existing passport and routines retain their integrated entry points',()=>{
 const flags={PILOT_CUSTOM_TASKS_ENABLED:'true',PILOT_ROUTINES_ENABLED:'true',PILOT_PASSPORTS_ENABLED:'true'};
 const source=progressiveWorkspaceNavigation(['passport','routines'],flags,{roster:true,term:true,workbook:true,passport:true,duty:true,rules:true});
 const links=sidebarItems(source,false,[]).map(item=>item.href);
 assert.ok(links.includes('/workspace/periodic-checks'));
 assert.ok(links.includes('/workspace/life-tasks'));
});
