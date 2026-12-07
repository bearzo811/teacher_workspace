import test from 'node:test';
import assert from 'node:assert/strict';
import {hasPairedDisplay} from '../lib/display-pairing-ui';
test('pairing setup stays open without a valid paired device, including revoked, expired and code-only records',()=>{
 const now=Date.parse('2026-12-07T00:00:00Z'),valid={paired_at:'2026-12-01T00:00:00Z',expires_at:'2027-01-01T00:00:00Z',revoked_at:null};
 assert.equal(hasPairedDisplay([],now),false);assert.equal(hasPairedDisplay([valid],now),true);
 for(const row of [{...valid,revoked_at:'2026-12-06T00:00:00Z'},{...valid,expires_at:'2026-12-07T00:00:00Z'},{...valid,paired_at:null},{...valid,expires_at:null},{...valid,expires_at:'invalid'}])assert.equal(hasPairedDisplay([row],now),false);
});
