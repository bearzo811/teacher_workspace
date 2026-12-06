import test from 'node:test';
import assert from 'node:assert/strict';
import {openCalendarPicker} from '../lib/date-picker';
function field(type='date'){const calls:string[]=[];return {calls,type,disabled:false,readOnly:false,value:'2026-12-06',focus(options?:FocusOptions){assert.equal(options?.preventScroll,true);calls.push('focus');},showPicker(){calls.push('calendar');}};}
test('date and month activation opens the native calendar without changing the value',()=>{for(const type of ['date','month']){const input=field(type);assert.equal(openCalendarPicker(input),true);assert.deepEqual(input.calls,['focus','calendar']);assert.equal(input.value,'2026-12-06');}});
test('disabled, readonly and non-calendar fields retain their existing behavior',()=>{for(const input of [{...field(),disabled:true},{...field(),readOnly:true},field('text'),field('number')]){assert.equal(openCalendarPicker(input),false);assert.deepEqual(input.calls,[]);}});
test('unsupported or rejected picker calls fall back without throwing or changing the date',()=>{const input=field();assert.equal(openCalendarPicker({...input,showPicker:undefined}),false);assert.deepEqual(input.calls,[]);assert.equal(openCalendarPicker({...input,showPicker(){throw new Error('not supported in this context');}}),false);assert.equal(input.value,'2026-12-06');});
