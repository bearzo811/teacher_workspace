import test from 'node:test';
import assert from 'node:assert/strict';
import {settlementHealth,type SettlementRun} from '../lib/settlement-health';
const base={today:'2026-11-30',modulesEnabled:true,enabled:true,enabledOn:'2026-11-01',runs:[] as SettlementRun[]};
const success:SettlementRun={day:'2026-11-29',status:'success',entry_count:0,attempts:1,error_code:null};
test('settlement health distinguishes opt-in, first day, missing and exact target-day receipts',()=>{
 assert.equal(settlementHealth({...base,modulesEnabled:false}).state,'module-off');
 assert.equal(settlementHealth({...base,enabled:false}).state,'disabled');
 assert.equal(settlementHealth({...base,enabledOn:'2026-11-30'}).state,'not-started');
 assert.equal(settlementHealth({...base,enabledOn:null}).state,'invalid');
 assert.equal(settlementHealth(base).state,'missing');
 assert.equal(settlementHealth({...base,runs:[{...success,day:'2026-11-28'},{...success,day:'2026-12-01'}]}).state,'missing','old or future success never hides a missing expected receipt');
 const result=settlementHealth({...base,runs:[success]});assert.equal(result.state,'success');assert.equal(result.expectedDay,'2026-11-29');assert.match(result.detail,/不區分人工執行或自然排程/);
 assert.equal(settlementHealth({...base,today:'2027-01-01',runs:[{...success,day:'2026-12-31'}]}).state,'success');
});
test('settlement health rejects ambiguous or malformed rows and never echoes raw errors',()=>{
 assert.equal(settlementHealth({...base,runs:[success,success]}).state,'invalid');
 assert.equal(settlementHealth({...base,runs:[{...success,entry_count:-1}]}).state,'invalid');
 assert.equal(settlementHealth({...base,runs:[{...success,status:'failed',entry_count:1}]}).state,'invalid','failure cannot also claim successful deductions');
 const failed=settlementHealth({...base,runs:[{...success,status:'failed',attempts:2,error_code:'private SQL with student information'}]});
 assert.equal(failed.state,'failed');assert.match(failed.detail,/未知類型/);assert.ok(!failed.detail.includes('private SQL'));
 assert.equal(settlementHealth({...base,today:'not-a-date'}).state,'invalid');
});
