import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {detectSheet,extractRows} from '../src/excel.js';
test('청구 양식의 메모는 상단·하단 제목 및 공백 제목을 모두 인식',()=>{
 for(const [line,title] of [[7,'메모'],[8,'메모'],[7,'메 모'],[8,'비고']]){
  const rows=Array.from({length:13},()=>[]);rows[4][7]='현장 - 기계 - 001';rows[5][7]='2026-12-02';Object.assign(rows[7],{0:'번호',2:'품명',8:'규격',11:'단위',19:'대리점'});rows[8][22]='구분';rows[line][23]=title;Object.assign(rows[11],{0:1,2:'C형강 찬넬',8:'150*5미터',11:'본',16:4,19:'안정기업',22:'기계',23:'절단 후 납품'});
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(rows),'청구');const info=detectSheet(wb,'청구');assert.equal(info.map.note,23);assert.equal(extractRows(info,{})[0].data.note,'절단 후 납품');
 }
});

