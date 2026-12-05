import test from 'node:test';
import assert from 'node:assert/strict';
import {bulkReceiptOps} from '../src/bulk-receipts.js';
import {addReceipt,receiptSummary} from '../src/receipts.js';
const record=(id,quantity)=>({id,kind:'request',version:2,data:{name:'부속',quantity,unit:'EA'}});
test('batch completes remaining quantities while preserving earlier receipts',()=>{
 const a=record('a',10),b=record('b',3);a.data=addReceipt(a.data,{quantity:4,actor:'tester'});
 const ops=bulkReceiptOps([a,b],[{id:'a',version:2},{id:'b',version:2}],'tester');
 assert.equal(ops[0].data.receipts.at(-1).quantity,6);assert.equal(ops[0].data.receipts.length,2);assert.equal(receiptSummary(ops[1].data).status,'입고완료');assert.equal(a.data.receipts.length,1);
});
test('stale, cancelled and completed requests stop the entire batch',()=>{
 const a=record('a',10),b=record('b',3);const selection=[{id:'a',version:2},{id:'b',version:2}];
 b.version=3;assert.throws(()=>bulkReceiptOps([a,b],selection,'tester'),/변경/);assert.equal(a.data.receipts,undefined);
 b.version=2;b.data.requestCancellation={active:true};assert.throws(()=>bulkReceiptOps([a,b],selection,'tester'),/취소/);
 delete b.data.requestCancellation;b.data=addReceipt(b.data,{quantity:3,actor:'tester'});assert.throws(()=>bulkReceiptOps([a,b],selection,'tester'),/남은/);
});
test('unconfirmed and duplicate selections are rejected',()=>{const a=record('a',null);assert.throws(()=>bulkReceiptOps([a],[{id:'a',version:2}],'tester'));a.data.quantity=3;assert.throws(()=>bulkReceiptOps([a],[{id:'a',version:2},{id:'a',version:2}],'tester'),/중복/)});
