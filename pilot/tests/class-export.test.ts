import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {validClassExport,inspectClassExport,exportFormat,maxExportBytes} from '../lib/class-export';
const classId='a0420000-0000-4000-8000-000000000001',exportId='a0420000-0000-4000-8000-000000000002';
function envelope(change:Record<string,unknown>={}){
 const payload=JSON.stringify({format:exportFormat,schema_revision:41,export_id:exportId,class:{id:classId,name:'虛構班級'},tables:{pilot_students:[{name:'虛構同學🙂'}]},...change});
 return {id:exportId,payload,sha256:createHash('sha256').update(payload).digest('hex'),bytes:Buffer.byteLength(payload),counts:{pilot_students:1}};
}
test('class export preserves byte-exact Unicode payload and binds its class, export ID and table counts',()=>{
 const data=envelope(),before=data.payload;
 assert.equal(validClassExport(data,classId),true);assert.equal(data.payload,before);
 assert.equal(validClassExport(data,'a0420000-0000-4000-8000-000000000003'),false);
 assert.equal(validClassExport({...data,bytes:data.payload.length},classId),false);
 assert.equal(validClassExport({...data,counts:{pilot_students:0}},classId),false);
 assert.equal(validClassExport({...data,id:classId},classId),false);
 assert.equal(validClassExport(envelope({format:'unknown'}),classId),false);
 assert.equal(validClassExport(envelope({class:{id:classId,owner_id:'private-login'}}),classId),false);
 for(const table of ['pilot_display_devices','pilot_teachers','pilot_classes','pilot_class_exports']){
  const value=envelope({tables:{[table]:[]}});assert.equal(validClassExport({...value,counts:{[table]:0}},classId),false);
 }
});
test('export envelopes reject malformed, oversized and truncated data before download',()=>{
 const data=envelope();
 for(const value of [null,[],{...data,payload:'{'},{...data,sha256:'not-a-hash'},{...data,bytes:maxExportBytes+1},{...data,counts:[]},{...data,counts:{pilot_students:1,unexpected:0}},envelope({tables:null}),envelope({schema_revision:42})])assert.equal(validClassExport(value,classId),false);
 const many=envelope({tables:{pilot_students:Array(50001).fill(null)}});assert.equal(validClassExport({...many,counts:{pilot_students:50001}},classId),false);
});
test('offline saved-file inspection catches foreign students, unbalanced ledgers and duplicate balances',()=>{
 const student='a0420000-0000-4000-8000-000000000003';
 const tables={pilot_students:[{id:student,class_id:classId,name:'虛構同學'}],pilot_reward_ledger:[{class_id:classId,student_id:student,coin_delta:3,xp_delta:0},{class_id:classId,student_id:student,coin_delta:-3,xp_delta:0}],pilot_reward_balances:[{class_id:classId,student_id:student,coin_net:0,xp_total:0}]};
 const make=(data:Record<string,unknown[]>)=>({...envelope({tables:data}),counts:Object.fromEntries(Object.entries(data).map(([key,rows])=>[key,rows.length]))});
 const correct=inspectClassExport(make(tables),classId);assert.deepEqual(correct.problems,[]);assert.equal(correct.students,1);assert.equal(correct.rows,4);
 assert.ok(inspectClassExport(make({...tables,pilot_reward_balances:[{...tables.pilot_reward_balances[0],coin_net:3}]}),classId).problems.some(p=>p.includes('不一致')));
 assert.ok(inspectClassExport(make({...tables,pilot_reward_balances:[]}),classId).problems.some(p=>p.includes('缺少對應餘額')));
 assert.ok(inspectClassExport(make({...tables,pilot_students:[]}),classId).problems.some(p=>p.includes('缺少對應名冊')));
 assert.ok(inspectClassExport(make({...tables,pilot_reward_balances:[tables.pilot_reward_balances[0],tables.pilot_reward_balances[0]]}),classId).problems.some(p=>p.includes('重複')));
 assert.ok(inspectClassExport(make({...tables,pilot_students:[{...tables.pilot_students[0],class_id:student}]}),classId).problems.some(p=>p.includes('其他班級')));
});
test('new homework history export revision keeps older files valid and requires its new tables',()=>{
 const names=['pilot_homework_check_history','pilot_homework_overdue_settings','pilot_homework_overdue_runs','pilot_homework_overdue_entries'];
 const tables=Object.fromEntries(['pilot_students',...names].map(name=>[name,[]]));
 const data={...envelope({schema_revision:44,tables}),counts:Object.fromEntries(Object.keys(tables).map(name=>[name,0]))};
 assert.equal(validClassExport(data,classId),true);assert.equal(validClassExport(envelope(),classId),true);
 for(const missing of names){const subset=Object.fromEntries(Object.entries(tables).filter(([name])=>name!==missing));const incomplete={...envelope({schema_revision:44,tables:subset}),counts:Object.fromEntries(Object.keys(subset).map(name=>[name,0]))};assert.equal(validClassExport(incomplete,classId),false);}
});
