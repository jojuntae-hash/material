import test from 'node:test';
import assert from 'node:assert/strict';
import {receiptSelection,revealActiveMenu} from '../src/request-selection.js';
import {addReceipt} from '../src/receipts.js';
const rows=[{id:'a',kind:'request',version:3,data:{quantity:10}},{id:'b',kind:'request',version:2,data:addReceipt({quantity:10},{quantity:10,actor:'test'})}];
test('checked IDs use refreshed versions and only eligible receipt targets',()=>{assert.deepEqual(receiptSelection(rows,['a','b']),[{id:'a',version:3}]);assert.deepEqual(receiptSelection(rows,['a','b'],true),[{id:'b',version:2}]);assert.deepEqual(receiptSelection(rows,['b']),[])});
test('missing or cancelled checked items are reported',()=>{assert.throws(()=>receiptSelection(rows,['unknown']));assert.throws(()=>receiptSelection([{...rows[0],data:{...rows[0].data,requestArchived:true}}],['a']))});
test('revealing an active menu changes only horizontal scrolling',()=>{const nav={scrollLeft:20,getBoundingClientRect:()=>({left:0,right:390})};revealActiveMenu(nav,{getBoundingClientRect:()=>({left:500,right:580})});assert.equal(nav.scrollLeft,210);revealActiveMenu(nav,{getBoundingClientRect:()=>({left:30,right:100})});assert.equal(nav.scrollLeft,210)});
