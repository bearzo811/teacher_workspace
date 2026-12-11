import test from 'node:test';import assert from 'node:assert/strict';
import {parseGradePaste,gradeCSV} from '../lib/grade-transfer';
test('spreadsheet paste preserves rows, blank and zero, and rejects the entire invalid or overflowing range',()=>{
 assert.deepEqual(parseGradePaste('0\t88.5\r\n\t100\r\n',2,2),{ok:true,cells:[[0,88.5],[null,100]]});
 for(const text of ['90\t101','90\n99\n88','=1+1','90\t80\n70'])assert.equal(parseGradePaste(text,2,2).ok,false);
 assert.equal(parseGradePaste('1\t2',2,1).ok,false);
});
test('CSV is Excel-friendly and escapes formula-like labels, quotes and line breaks',()=>{
 const text=gradeCSV([['姓名','成績'],['=公式',0],['長"姓名\n換行',null]]);
 assert.ok(text.startsWith('\ufeff'));assert.ok(text.includes('"\'=公式","0"'));assert.ok(text.includes('"長""姓名\n換行",""'));
});
