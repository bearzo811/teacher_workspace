import test from 'node:test';
import assert from 'node:assert/strict';
import {canEnterDisplayShop} from '../lib/display-shop-access';
const ready={enabled:true,students:[{id:'own'}],eligibility:{shop_open:true,learning_clear:true,rules_confirmed:true,level:1,coins:0}};
test('shop entrance fails closed for every unavailable eligibility state, including stale links',()=>{
 assert.equal(canEnterDisplayShop(ready,'own'),true); // Zero coins does not prohibit browsing.
 assert.equal(canEnterDisplayShop(null,'own'),false);
 assert.equal(canEnterDisplayShop(ready,'other'),false);
 assert.equal(canEnterDisplayShop(ready,null),false);
 assert.equal(canEnterDisplayShop({...ready,enabled:false},'own'),false);
 assert.equal(canEnterDisplayShop({...ready,eligibility:null},'own'),false);
 for(const field of ['shop_open','learning_clear','rules_confirmed'] as const)
  assert.equal(canEnterDisplayShop({...ready,eligibility:{...ready.eligibility,[field]:false}},'own'),false);
 assert.equal(canEnterDisplayShop({...ready,eligibility:{...ready.eligibility,level:null}},'own'),false);
});
