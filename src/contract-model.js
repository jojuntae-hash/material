export const CONTRACT_TYPE='contract-ledger';
export const text=v=>String(v??'').trim();
const norm=v=>text(v).normalize('NFKC').replace(/\s+/gu,'').toUpperCase();
const numeric=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
const codeOf=v=>text(v).match(/^(\d{2,8})\s+(.+)$/);
export function parseContractSheets(sheets,sourceName,sourceHash=''){
 const summaryName=sheets['총괄표']?'총괄표':sheets['총괄집계표']?'총괄집계표':'';
 if(!summaryName||!sheets['내역서'])throw Error('기성서류의 총괄표(또는 총괄집계표)와 내역서 시트가 필요합니다.');
 const summary=sheets[summaryName],detail=sheets['내역서'];
 const trade=summaryName==='총괄표'?'기계':'소방',nameCol=trade==='기계'?1:0,at=(r,k)=>r[nameCol+k];
 const sections=[];let totals={},indirect=false,code='';const items=[];
 for(const r of summary){const name=text(at(r,0)),key=norm(name),m=codeOf(name);
  if(m)sections.push({code:m[1],name:m[2],material:numeric(at(r,5)),labor:numeric(at(r,7)),expense:numeric(at(r,9)),amount:numeric(at(r,11))});
  if(key==='직접공사비계')totals={...totals,material:numeric(at(r,5)),labor:numeric(at(r,7)),expense:numeric(at(r,9)),direct:numeric(at(r,11))};
  if(key==='간접공사비계')totals.indirect=numeric(at(r,11));if(key==='공사비계')totals.total=numeric(at(r,11));
 }
 for(const section of sections)section.parentCode=sections.filter(s=>s.code!==section.code&&section.code.startsWith(s.code)).sort((a,b)=>b.code.length-a.code.length)[0]?.code||'';
 const sectionMap=new Map(sections.map(s=>[s.code,s]));
 for(let i=4;i<detail.length;i++){
  const r=detail[i],name=text(at(r,0)),key=norm(name),m=codeOf(name);
  if(key.startsWith('2.간접공사비')){indirect=true;code='';continue;}
  if(m){code=m[1];continue;}
  if(!name||!text(at(r,2))||['1.직접공사비','직접공사비계','간접공사비계','공사비계','품명'].includes(key))continue;
  const ancestors=sections.filter(s=>code.startsWith(s.code)).sort((a,b)=>a.code.length-b.code.length);
  const note=typeof r[nameCol+32]==='string'?text(r[nameCol+32]):'';
  const item={id:`${trade}:${i+1}`,scope:indirect?'indirect':'direct',code,section:ancestors.map(s=>s.name).join(' / ')||sectionMap.get(code)?.name||'간접공사비',name,spec:text(at(r,1)),unit:text(at(r,2)),quantity:numeric(at(r,3)),materialUnit:numeric(at(r,4)),materialAmount:numeric(at(r,5)),laborUnit:numeric(at(r,6)),laborAmount:numeric(at(r,7)),expenseUnit:numeric(at(r,8)),expenseAmount:numeric(at(r,9)),totalUnit:numeric(at(r,10)),amount:numeric(at(r,11)),note,sourceRow:i+1};
  items.push(item);
 }
 if(!items.some(i=>i.scope==='indirect')){let inside=false;for(let i=0;i<summary.length;i++){const r=summary[i],name=text(at(r,0)),key=norm(name);if(key.startsWith('2.간접공사비')){inside=true;continue;}if(key==='간접공사비계')inside=false;if(!inside||!name||!text(at(r,2)))continue;items.push({id:`${trade}:summary:${i+1}`,scope:'indirect',code:'',section:'간접공사비',name,spec:text(at(r,1)),unit:text(at(r,2)),quantity:numeric(at(r,3)),materialUnit:numeric(at(r,4)),materialAmount:numeric(at(r,5)),laborUnit:numeric(at(r,6)),laborAmount:numeric(at(r,7)),expenseUnit:numeric(at(r,8)),expenseAmount:numeric(at(r,9)),totalUnit:numeric(at(r,10)),amount:numeric(at(r,11)),note:'',sourceRow:i+1,sourceSheet:summaryName});}}
 const data={type:CONTRACT_TYPE,schema:1,trade,sourceName,sourceHash,sheet:'내역서',summarySheet:summaryName,totals,sections,items,importedAt:new Date().toISOString()};validateContract(data);return data;
}
export function validateContract(d){
 if(d?.type!==CONTRACT_TYPE||d.schema!==1||!['기계','소방'].includes(d.trade)||!Array.isArray(d.items)||!d.items.length||d.items.length>10000||!Array.isArray(d.sections))throw Error('지원되는 계약 내역이 아닙니다.');
 for(const key of ['direct','indirect','total','material','labor','expense'])if(!Number.isFinite(d.totals?.[key]))throw Error('계약 요약 금액을 확인하세요.');
 for(const item of d.items){if(!item.name||!item.unit||!['direct','indirect'].includes(item.scope)||!Number.isInteger(item.sourceRow)||item.sourceRow<1)throw Error('품목의 이름·단위·원본 행을 확인하세요.');for(const key of ['amount','materialAmount','laborAmount','expenseAmount','quantity','totalUnit','materialUnit','laborUnit','expenseUnit'])if(item[key]!==null&&!Number.isFinite(item[key]))throw Error('숫자가 아닌 계약 값이 있습니다.');}
 const sum=scope=>d.items.filter(i=>i.scope===scope).reduce((a,i)=>a+(i.amount??0),0);
 if(Math.abs(sum('direct')-d.totals.direct)>1||Math.abs(d.totals.direct+d.totals.indirect-d.totals.total)>1||Math.abs(d.totals.material+d.totals.labor+d.totals.expense-d.totals.direct)>1)throw Error('직접비 내역 합계와 계약 요약이 일치하지 않습니다.');
 // Some source files keep indirect items only in their summary.
 if(d.items.some(i=>i.scope==='indirect')&&Math.abs(sum('indirect')-d.totals.indirect)>1)throw Error('간접비 내역 합계가 일치하지 않습니다.');
 return d;
}
export function contractGroups(datasets,filter={}){
 const groups=new Map(),terms=text(filter.q).toLowerCase().split(/\s+/u).filter(Boolean);
 for(const data of datasets){if(filter.trade&&data.trade!==filter.trade)continue;for(const item of data.items){
  if((filter.scope||'direct')!=='all'&&item.scope!==(filter.scope||'direct'))continue;
  if(filter.code&&!item.code.startsWith(filter.code))continue;
  const hay=[item.name,item.spec,item.section,item.note,item.code].join(' ').replace(/\s+/gu,'').toLowerCase();if(!terms.every(t=>hay.includes(t.replace(/\s+/gu,''))))continue;
  const key=JSON.stringify([data.trade,item.scope,norm(item.name),norm(item.spec),norm(item.unit),...(filter.individual?[item.sourceSheet||data.sheet,item.sourceRow]:[])]);
  if(!groups.has(key))groups.set(key,{key,trade:data.trade,name:item.name,spec:item.spec,unit:item.unit,quantity:0,unknown:0,amount:0,materialAmount:0,laborAmount:0,expenseAmount:0,rows:[],codes:new Set(),rates:new Set()});
  const g=groups.get(key);if(item.quantity===null)g.unknown++;else g.quantity+=item.quantity;for(const k of ['amount','materialAmount','laborAmount','expenseAmount'])g[k]+=item[k]??0;
  g.rows.push({...item,sourceName:data.sourceName,sheet:item.sourceSheet||data.sheet});g.codes.add(item.code);g.rates.add(item.totalUnit);
 }}
 return [...groups.values()].map(g=>({...g,quantity:g.unknown===g.rows.length?null:g.quantity,section:g.rows[0]?.section,sourceRow:g.rows[0]?.sourceRow,materialUnit:g.rows[0]?.materialUnit,laborUnit:g.rows[0]?.laborUnit,expenseUnit:g.rows[0]?.expenseUnit,count:g.rows.length,sectionCount:g.codes.size,rate:g.rates.size===1?[...g.rates][0]:null,differentRates:g.rates.size>1}));
}
export function sortContractRows(rows,key='name',direction='asc'){
 const collator=new Intl.Collator('ko',{numeric:true,sensitivity:'base'}),sign=direction==='desc'?-1:1;
 return [...rows].sort((a,b)=>{const x=a[key],y=b[key];if(x===null||x===undefined||x==='')return y===null||y===undefined||y===''?0:1;if(y===null||y===undefined||y==='')return -1;return sign*(typeof x==='number'&&typeof y==='number'?x-y:collator.compare(String(x),String(y)));});
}

export function contractSectionTree(sections,{q='',code='',key='code',direction='asc',collapsed=new Set()}={}){
 const id=s=>JSON.stringify([s.trade,s.code]),children=new Map(),parents=new Map();
 for(const s of sections){const parent=sections.filter(p=>p.trade===s.trade&&p.code!==s.code&&s.code.startsWith(p.code)).sort((a,b)=>b.code.length-a.code.length)[0];parents.set(id(s),parent);const pid=parent?id(parent):'';if(!children.has(pid))children.set(pid,[]);children.get(pid).push(s);}
 const terms=text(q).toLowerCase().split(/\s+/u).filter(Boolean),included=new Set();
 for(const s of sections){const hay=(s.name+s.code).replace(/\s+/gu,'').toLowerCase();if((!code||s.code.startsWith(code))&&terms.every(t=>hay.includes(t))){let current=s;while(current){included.add(id(current));current=parents.get(id(current));}}}
 const result=[];function visit(pid,depth){for(const s of sortContractRows(children.get(pid)||[],key,direction)){const sid=id(s);if(!included.has(sid))continue;const hasChildren=(children.get(sid)||[]).some(c=>included.has(id(c))),isCollapsed=collapsed.has(sid)&&!terms.length&&!code;result.push({...s,treeId:sid,depth,hasChildren,isCollapsed});if(!isCollapsed)visit(sid,depth+1);}}visit('',0);return result;
}
