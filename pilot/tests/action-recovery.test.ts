import test from 'node:test';
import assert from 'node:assert/strict';
import {needsDeploymentRefresh} from '../lib/action-recovery';
test('deployment-skew action failure asks for refresh without treating auth, network or database errors as a safe replay',()=>{
 const observed=new Error('Server Action "40e3967c5b5e882c8bf5107d81304228d355f45d42" was not found on the server.');observed.name='UnrecognizedActionError';
 assert.equal(needsDeploymentRefresh(observed),true);
 for(const error of [null,undefined,new Error('Failed to fetch'),new Error('Database timeout'),{name:'AuthError'},'UnrecognizedActionError'])assert.equal(needsDeploymentRefresh(error),false);
});
