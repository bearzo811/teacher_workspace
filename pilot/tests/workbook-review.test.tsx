import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
const require=createRequire(import.meta.url);
require.extensions['.css']=module=>{module.exports={__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};};
const {WorkbookReview}=require('../app/workspace/workbooks/review');
test('workbook list defaults to compact rows with no repeated editing forms or stop confirmations',()=>{
 const html=renderToStaticMarkup(<WorkbookReview classId="c" books={[{id:'a',name:'數習',subject:'數學',archived:false},{id:'b',name:'已停用',subject:'國語',archived:true}]}/>);
 assert.match(html,/數習/);assert.match(html,/已停用（1）/);assert.match(html,/復原/);assert.match(html,/新增簿本/);assert.doesNotMatch(html,/<form|<input|確認停用/);assert.equal((html.match(/>編輯</g)??[]).length,1);
});
