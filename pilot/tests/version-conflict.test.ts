import test from 'node:test';
import assert from 'node:assert/strict';
import {isVersionConflict} from '../lib/version-conflict';
test('application conflicts prompt reload but network and authorization failures never masquerade as stale state',()=>{
 assert.equal(isVersionConflict({code:'PT409'}),true);assert.equal(isVersionConflict({code:'40001'}),true);
 for(const error of [null,undefined,{}, {code:'42501'},{code:'23514'},{code:'PGRST301'},{code:'TimeoutError'}])assert.equal(isVersionConflict(error),false);
});
