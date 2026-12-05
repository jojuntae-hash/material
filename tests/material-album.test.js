import test from 'node:test';
import assert from 'node:assert/strict';
import {albumPage,validateAlbum} from '../src/material-album-model.js';
const rows=Array.from({length:101},(_,i)=>({id:String(i),kind:'batch',data:{type:'material-photo',name:'엘보 '+String(i).padStart(3,'0'),spec:'80A',category:i%2?'pipe':'valve',note:'스테인리스',createdAt:new Date(2026,0,i+1).toISOString()}}));
test('pagination caps to last page and respects sizes',()=>{const result=albumPage(rows,{page:99});assert.equal(result.pages,5);assert.equal(result.page,5);assert.equal(result.rows.length,5);assert.equal(albumPage(rows,{pageSize:48}).rows.length,48);assert.equal(albumPage(rows,{pageSize:999}).rows.length,24)});
test('category and multiple search terms combine while archived records are omitted',()=>{const result=albumPage(rows,{category:'pipe',query:'엘보 80A 스테인리스'});assert.equal(result.total,50);assert.equal(albumPage([{...rows[0],data:{...rows[0].data,archived:true}}]).total,0);assert.equal(albumPage(rows,{query:'없는자재'}).total,0)});
test('name order and validation are deterministic',()=>{assert.equal(albumPage(rows,{sort:'name'}).rows[0].data.name,'엘보 000');assert.throws(()=>validateAlbum({name:'',photo:{id:'p'},thumbnail:{id:'t'}}));assert.throws(()=>validateAlbum({name:'엘보'}));validateAlbum({name:'엘보',photo:{id:'p'},thumbnail:{id:'t'}})});
