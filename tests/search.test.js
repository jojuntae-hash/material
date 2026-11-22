import {test} from 'node:test';
import assert from 'node:assert/strict';
import {filterRequests,matchesSearch} from '../src/core.js';
test('띄어쓰기·탭·줄바꿈에 관계없이 검색하고 영문 대소문자 무시',()=>{
 for(const name of ['빔클램프 브라켓','빔 클램프 브라켓']){
 const records=[{id:'1',kind:'request',data:{name,date:'2026-10-20',trade:'기계',location:'지상 2층',applicant:'홍 길동'}}];
 for(const q of ['빔클램프','빔 클램프',' 빔  클램프 ','빔\t클램프','빔\n클램프'])assert.equal(filterRequests(records,{q}).length,1);
 assert.equal(filterRequests(records,{q:'빔 클램프',trade:'소방'}).length,0);
 assert.equal(filterRequests(records,{location:'지상2 층',applicant:'홍길동'}).length,1);
 assert.equal(filterRequests(records,{q:'볼밸브'}).length,0);
 }
 assert.equal(matchesSearch('STS 관','sts관'),true);
 assert.equal(matchesSearch('대리점 이름','대리점이름'),true);
 assert.equal(matchesSearch(undefined,'빔'),false);
});

test('띄어쓴 검색어는 순서에 관계없이 모든 단어를 포함해야 한다',()=>{
 const row=(id,name,spec)=>({id,kind:'request',data:{trade:'기계',date:'2026-11-23',name,spec,unit:'EA',quantity:1}});
 const records=[row('a','레듀샤 (SH,위생용)','60*50'),row('b','레듀샤 (소방)','60*50'),row('c','티 (SH,위생용)','60*50')];
 for(const q of ['레듀샤 위생','위생 레듀샤',' 레듀샤  위생 ','레듀샤\t위생 60'])assert.deepEqual(filterRequests(records,{q}).map(r=>r.id),['a']);
 assert.equal(filterRequests(records,{q:'레듀샤 위생 100'}).length,0);
 assert.equal(matchesSearch('단니플(나사) 40A','단니 40'),true);
 assert.equal(matchesSearch('레듀샤 (SH,위생용)','레듀샤 소방'),false);
});
