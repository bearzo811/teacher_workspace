import test from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {testDatabase} from './helpers/database';
import {parseSettlementAudits,auditState,auditIssueLabel} from '../lib/settlement-audit';import {developerAccessMessage} from '../lib/developer-access';
const report={issues:{},sources:{passport:{entries:1,actual_coins:-1},homework:{entries:0,actual_coins:0}}};
const row={day:'2026-12-14',status:'passed',checked_at:'2026-12-14T16:20:00Z',report};
test('audit read validates results and never treats stale, malformed or not-yet-due data as current success',()=>{
 const rows=parseSettlementAudits([row]);assert.ok(rows);assert.equal(auditState(rows,new Date('2026-12-14T16:30:00Z'),'2026-12-14').state,'passed');
 assert.equal(auditState(rows,new Date('2026-12-15T16:30:00Z'),'2026-12-14').state,'missing');
 assert.equal(auditState([],new Date('2026-12-14T16:10:00Z'),'2026-12-14').state,'waiting');
 assert.equal(auditState(rows,new Date('2026-12-14T16:30:00Z'),'2026-12-15').state,'waiting');
 assert.equal(auditState([],new Date('2026-12-14T16:30:00Z'),null).state,'disabled');
 assert.equal(parseSettlementAudits([{...row,report:{...report,issues:{passport_absent_receipt:1}}}]),null);
 assert.equal(parseSettlementAudits([row,row]),null);assert.equal(parseSettlementAudits([{...row,checked_at:'invalid'}]),null);
 assert.equal(parseSettlementAudits([{...row,report:{issues:{},sources:{}}}]),null);
 assert.equal(auditIssueLabel('homework_absent_receipt'),'作業在請假日產生扣點收據');assert.ok(!auditIssueLabel('<secret>').includes('<secret>'));
 assert.equal(parseSettlementAudits([{...row,status:'failed',report:{error_code:'XX000'}}])?.[0].status,'failed');
 assert.match(developerAccessMessage('denied').detail,/切換/);assert.match(developerAccessMessage('unavailable').detail,/重新整理/);
});
test('owner audit reads are bounded, tenant-scoped, anonymous denied and cannot execute reconciliation',async()=>{
 const {db,teacher,login}=await testDatabase('0091'),owner=randomUUID(),other=randomUUID();
 try{
 await teacher(owner);const room=(await db.query<{id:string}>("select create_pilot_class_with_roster('核帳測試班',array['測試學生']) id")).rows[0].id;
 await teacher(other);const room2=(await db.query<{id:string}>("select create_pilot_class_with_roster('另一班',array['另一學生']) id")).rows[0].id;
 await db.exec('reset role');await db.query("insert into pilot_private.settlement_audits(class_id,day,status,report) select $1,'2026-11-01'::date+n,'passed',$2::jsonb from generate_series(0,20) n",[room,JSON.stringify(report)]);
 await login(owner);const read=(await db.query<{v:unknown}>('select list_pilot_settlement_audits($1) v',[room])).rows[0].v;
 const parsed=parseSettlementAudits(read);assert.equal(parsed?.length,14);assert.equal(parsed?.[0].day,'2026-11-21');assert.ok(!(JSON.stringify(read).includes('class_id')));
 await assert.rejects(()=>db.query('select list_pilot_settlement_audits($1)',[room2]),/denied/);await assert.rejects(()=>db.query('select pilot_private.run_settlement_audit()'));
 await login(other);await assert.rejects(()=>db.query('select list_pilot_settlement_audits($1)',[room]),/denied/);
 await db.exec('set role anon');await assert.rejects(()=>db.query('select list_pilot_settlement_audits($1)',[room]));
 }finally{await db.close();}
});
test('developer login only returns to fixed destinations; arbitrary next URLs cannot become redirects',async()=>{
 const {loginDestination}=await import('../lib/login-intent');
 assert.equal(loginDestination('developer'),'/developer');assert.equal(loginDestination('workspace'),'/workspace');
 for(const value of [undefined,'https://evil.example','//evil.example','/developer?admin=true','DEVELOPER'])assert.equal(loginDestination(value),'/workspace');
 assert.match(developerAccessMessage('signed-out').title,/登入/);
});
