import test from 'node:test';
import assert from 'node:assert/strict';
import {bulkReceiptOps,bulkCancelReceiptOps} from '../src/bulk-receipts.js';
import {addReceipt,receiptSummary} from '../src/receipts.js';
const row=(id,received=0)=>{let data={quantity:10,unit:'EA'};if(received)data=addReceipt(data,{quantity:received,actor:'tester'});return {id,kind:'request',version:1,data}};
const select=rows=>rows.map(r=>({id:r.id,version:r.version}));
test('mixed complete and unreceived selections fail entirely for both operations',()=>{const rows=[row('a',10),row('b')],before=JSON.stringify(rows);assert.throws(()=>bulkReceiptOps(rows,select(rows),'tester'),/전체 처리를 중단/);assert.throws(()=>bulkCancelReceiptOps(rows,select(rows),'tester'),/전체 처리를 중단/);assert.equal(JSON.stringify(rows),before)});
test('complete and partial receipt cancellation retains original events and cancels all active receipts',()=>{const rows=[row('a',10),row('b',3)];rows[1].data=addReceipt(rows[1].data,{quantity:2,actor:'tester'});const before=JSON.stringify(rows),ops=bulkCancelReceiptOps(rows,select(rows),'tester');assert.ok(ops.every(op=>receiptSummary(op.data).received===0));assert.equal(ops[1].data.receipts.length,4);assert.equal(JSON.stringify(rows),before)});
test('stale selection and repeated cancellation are rejected',()=>{const rows=[row('a',10)];assert.throws(()=>bulkCancelReceiptOps(rows,[{id:'a',version:0}],'tester'),/変更|변경/);const ops=bulkCancelReceiptOps(rows,select(rows),'tester');assert.throws(()=>bulkCancelReceiptOps(ops,select(ops),'tester'),/미입고/)});
