import test from 'node:test';
import assert from 'node:assert/strict';
import {addReceipt,receiptToday,validateReceipts} from '../src/receipts.js';
import {bulkReceiptOps} from '../src/bulk-receipts.js';
test('Korean date defaults correctly at UTC day boundary',()=>assert.equal(receiptToday('2026-12-04T16:00:00Z'),'2026-12-05'));
test('selected date differs from recorded timestamp',()=>{const r=addReceipt({quantity:3},{quantity:3,actor:'tester',at:'2026-12-05T02:00:00Z',date:'2026-12-01'});assert.equal(r.receipts[0].date,'2026-12-01');assert.equal(r.receipts[0].at,'2026-12-05T02:00:00Z')});
test('impossible dates and empty dates are rejected',()=>{for(const date of ['', '2026-02-30','invalid'])assert.throws(()=>addReceipt({quantity:1},{quantity:1,actor:'tester',date}),/입고일/)});
test('legacy events without a date still validate',()=>validateReceipts({quantity:1,receipts:[{id:'r',type:'receive',quantity:1,actor:'tester',at:'2026-12-01T00:00:00Z'}]}));
test('batch uses selected receipt date for each item',()=>{const rows=[{id:'1',kind:'request',version:1,data:{quantity:1}},{id:'2',kind:'request',version:1,data:{quantity:4}}];const ops=bulkReceiptOps(rows,rows.map(r=>({id:r.id,version:1})),'tester','2026-12-02');assert.ok(ops.every(o=>o.data.receipts[0].date==='2026-12-02'))});
