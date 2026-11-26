import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {uploadQueueSummary} from '../src/upload-queue.js';
const source=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
const start=source.indexOf('async function commitUpload()'),code=source.slice(start,source.indexOf('\n\n',start));
function fixture(fail=false){
 let seq=0;const calls=[];const queue=['기계','소방'].map((trade,i)=>({filename:trade+'.xlsx',file:{name:trade+'.xlsx'},sheet:'청구',wb:{SheetNames:['청구','기타']},info:{supported:true},confirmed:true,map:{quantity:3},rows:[{id:'request-'+i,selected:true,data:{name:'검증',trade,quantity:2}},{id:'pending-'+i,selected:false,data:{name:'보류'}}]}));
 const store={mode:'local',records:[],files:[],putFile:async file=>({id:'file-'+file.name}),apply:async ops=>{calls.push(ops);if(fail)throw Error('저장 실패');},persist:async()=>{}};
 const ctx=vm.createContext({store,upload:queue[0],uploadQueue:queue,uploadQueueIndex:0,uploadScope:'scope',uploadOperationId:'operation',view:'upload',currentUploads:()=>queue,currentUploadScope:()=> 'scope',uploadQueueSummary,validateRecord:()=>{},confirm:()=>true,uuid:()=> 'id-'+(++seq),render:()=>{},toast:()=>{}});
 vm.runInContext(code,ctx);return {ctx,store,calls,queue};
}
test('여러 파일의 청구·보류·원본 메타는 한 번의 작업으로 저장',async()=>{
 const f=fixture();await f.ctx.commitUpload();assert.equal(f.calls.length,1);const ops=f.calls[0];assert.equal(ops.filter(o=>o.kind==='request').length,2);assert.equal(ops.filter(o=>o.kind==='file').length,2);
 const batches=ops.filter(o=>o.kind==='batch');assert.equal(batches.length,2);assert.equal(batches[0].data.filename,'기계.xlsx');assert.equal(batches[1].data.filename,'소방.xlsx');assert.equal(batches[0].data.pending.length,1);assert.equal(f.store.files.length,2);assert.equal(f.ctx.upload,null);
});
test('저장 실패 시 검토 내용을 유지하고 재시도에서 원본을 중복 업로드하지 않음',async()=>{
 const f=fixture(true);await assert.rejects(()=>f.ctx.commitUpload(),/저장 실패/);assert.equal(f.ctx.uploadQueue.length,2);assert.equal(f.store.files.length,0);let uploads=0;f.store.putFile=async()=>{uploads++;};f.store.apply=async()=>{};await f.ctx.commitUpload();assert.equal(uploads,0);
});
