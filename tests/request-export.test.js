import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {unzipSync,strFromU8} from 'fflate';
import {buildRequestExport} from '../src/excel.js';
const receipt=(id,quantity)=>({id,type:'receive',quantity});
const rows=[{data:{name:'완료',quantity:3,receipts:[receipt('a',3)]}},{data:{name:'부분',quantity:3,receipts:[receipt('b',1)]}},{data:{name:'미입고',quantity:3}},{data:{name:'입고취소',quantity:3,receipts:[receipt('c',3),{id:'d',type:'cancel',receiptId:'c'}]}},{data:{name:'수량미확인',quantity:null}}];
test('청구내역 엑셀 입고 상태와 수량은 유효 입고 이력 기준이며 필터 범위에 포함',()=>{const bytes=buildRequestExport(rows,()=>''),wb=XLSX.read(bytes,{type:'array'}),ws=wb.Sheets['청구내역'],data=XLSX.utils.sheet_to_json(ws,{header:1,defval:null});assert.deepEqual(data[0].slice(6,9),['입고상태','입고수량','미입고수량']);assert.deepEqual(data.slice(1).map(r=>r.slice(6,9)),[['입고완료',3,0],['일부입고',1,2],['미입고',0,3],['미입고',0,3],['미입고',0,null]]);assert.equal(ws['!autofilter'].ref,'A1:T6');const zip=unzipSync(bytes),sheet=strFromU8(zip['xl/worksheets/sheet1.xml']),styles=strFromU8(zip['xl/styles.xml']);assert.ok(sheet.includes('sqref="G2:G6"'));assert.ok(sheet.includes('$G2="입고완료"'));assert.ok(sheet.includes('$G2="일부입고"'));assert.ok(styles.includes('FFE2F0D9'));assert.ok(styles.includes('FFFFF2CC'));assert.ok(!styles.includes('bgColor indexed="64"'));assert.ok(styles.includes('bgColor rgb="FFE2F0D9"'));assert.ok(styles.includes('color rgb="FF000000"'));});
test('빈 청구내역도 정상 엑셀 생성',()=>{const wb=XLSX.read(buildRequestExport([],()=>''),{type:'array'});assert.equal(wb.Sheets['청구내역'].G1.v,'입고상태');});
