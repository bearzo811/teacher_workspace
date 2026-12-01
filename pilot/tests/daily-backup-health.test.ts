import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyBackupHealth,type BackupRun} from '../lib/daily-backup-health';
const run:BackupRun={day:'2026-12-01',status:'success',attempts:1,bytes:123,error_code:null,finished_at:'2026-12-01T02:03:00+08:00'};
test('backup freshness allows scheduling jitter and runtime until Taipei 03:05, then requires the current day',()=>{
 assert.equal(dailyBackupHealth([run],new Date('2026-12-02T03:04:59+08:00')).state,'verified');
 const overdue=dailyBackupHealth([run],new Date('2026-12-02T03:05:00+08:00'));
 assert.equal(overdue.state,'missing');assert.equal(overdue.expectedDay,'2026-12-02');
 assert.equal(dailyBackupHealth([{...run,day:'2026-11-30',finished_at:'2026-11-30T02:03:00+08:00'}],new Date('2026-12-02T02:00:00+08:00')).state,'missing');
 const current=dailyBackupHealth([run],new Date('2026-12-01T10:00:00+08:00'));
 assert.equal(current.state,'verified');assert.match(current.detail,/不區分人工觸發與自然排程/);
 assert.equal(dailyBackupHealth([{...run,day:'2026-12-31',finished_at:'2026-12-31T02:03:00+08:00'}],new Date('2027-01-01T02:30:00+08:00')).state,'verified');
});
test('backup failure and unfinished work never inherit success from older backups',()=>{
 const today={...run,day:'2026-12-02',status:'running' as const,bytes:null,finished_at:null};
 assert.equal(dailyBackupHealth([run,today],new Date('2026-12-02T02:30:00+08:00')).state,'running');
 assert.equal(dailyBackupHealth([run,today],new Date('2026-12-02T03:04:59+08:00')).state,'running');
 assert.equal(dailyBackupHealth([run,today],new Date('2026-12-02T03:05:00+08:00')).state,'late');
 assert.equal(dailyBackupHealth([run,{...today,status:'failed',error_code:'storage',finished_at:'2026-12-02T02:40:00+08:00'}],new Date('2026-12-02T03:00:00+08:00')).state,'failed');
 assert.equal(dailyBackupHealth([],new Date('2026-12-02T15:00:00+08:00')).state,'unknown','no history does not invent a first-run date');
});
test('backup health rejects ambiguous records and keeps raw failures out of the message',()=>{
 const now=new Date('2026-12-01T10:00:00+08:00');
 for(const value of [null,{},[run,run],[{...run,day:'2026-12-02'}],[{...run,finished_at:null}],[{...run,bytes:0}],[{...run,attempts:4}],[{...run,status:'failed',bytes:null,error_code:'private student data'}],[{...run,status:'running',bytes:null}],[{...run,finished_at:'2026-12-01T11:00:00+08:00'}]])assert.equal(dailyBackupHealth(value,now).state,'unavailable');
 assert.equal(dailyBackupHealth([run],new Date('invalid')).state,'unavailable');
 const failed=dailyBackupHealth([run],now,true);assert.equal(failed.state,'unavailable');assert.deepEqual(failed.runs,[]);
 assert.ok(!JSON.stringify(failed).includes('private student data'));
});
