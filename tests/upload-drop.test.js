import test from 'node:test';
import assert from 'node:assert/strict';
import {validateUploadFiles} from '../src/upload-drop.js';
import {markUploadDuplicates,uploadQueueSummary} from '../src/upload-queue.js';
test('여러 엑셀은 최대 10개·파일당 15MB·합계50MB로 검증',()=>{
 const file={name:'청구서.XLSX',size:15*1024*1024};assert.deepEqual(validateUploadFiles([file,file]),[file,file]);
 assert.throws(()=>validateUploadFiles([]),/1~10/);assert.throws(()=>validateUploadFiles(Array(11).fill(file)),/1~10/);
 assert.throws(()=>validateUploadFiles([{name:'청구서.pdf',size:100}]),/xlsx/);assert.throws(()=>validateUploadFiles([{...file,size:file.size+1}]),/15MB/);
 assert.throws(()=>validateUploadFiles(Array(4).fill(file)),/50MB/);
});
test('파일 사이 중복은 기본 해제하고 모든 파일 확인 후 전체 반영 가능',()=>{
 const row=(name)=>({selected:true,duplicate:false,data:{trade:'기계',date:'2026-11-26',name,spec:'40A',unit:'EA',quantity:2}});
 const a={wb:{},confirmed:true,info:{supported:true},rows:[row('공구')]},b={wb:{},confirmed:false,info:{supported:true},rows:[row('공구'),row('신규')]};
 markUploadDuplicates([a,b],[]);assert.equal(b.rows[0].duplicate,true);assert.equal(b.rows[0].selected,false);assert.equal(a.rows[0].selected,true);
 assert.deepEqual(uploadQueueSummary([a,b]),{selected:2,pending:1,ready:false,duplicates:0});b.confirmed=true;assert.equal(uploadQueueSummary([a,b]).ready,true);
 b.rows[0].selected=true;markUploadDuplicates([a,b],[]);assert.equal(b.rows[0].selected,true);assert.equal(uploadQueueSummary([a,b]).duplicates,1);
 b.info.supported=false;assert.equal(uploadQueueSummary([a,b]).ready,false);
});
