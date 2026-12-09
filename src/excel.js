import {receiptSummary} from './receipts.js';
import {zipSync,unzipSync,strToU8,strFromU8} from 'fflate';
import {inferRequestTrade} from './core.js';
import * as XLSX from 'xlsx';
import {clean,uuid,resolveVendors,fingerprint,validateRecord} from './core.js';
import {resolveColumns} from './vendors.js';
export const columnName=XLSX.utils.encode_col;
export function excelDate(value,date1904=false){
 if(value instanceof Date)return `${value.getFullYear()}-${String(value.getMonth()+1).padStart(2,'0')}-${String(value.getDate()).padStart(2,'0')}`;
 if(typeof value==='number'){const d=XLSX.SSF.parse_date_code(value,{date1904});return d?`${d.y}-${String(d.m).padStart(2,'0')}-${String(d.d).padStart(2,'0')}`:'';}
 const m=String(value||'').match(/(20\d{2})[.\-/년\s]+(\d{1,2})[.\-/월\s]+(\d{1,2})/);return m?`${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`:'';
}
export async function readWorkbook(file){if(file.size>15*1024*1024)throw Error('엑셀은 15MB 이하로 선택하세요.');if(!/\.xlsx$/i.test(file.name))throw Error('.xlsx 형식만 지원합니다.');const bytes=await file.arrayBuffer();const wb=XLSX.read(bytes,{type:'array',cellDates:false,sheetRows:10001});return wb;}
export function detectSheet(wb,name,filename=''){
 const s=wb.Sheets[name],rows=XLSX.utils.sheet_to_json(s,{header:1,defval:'',blankrows:true});
 if(rows.length>10000)throw Error('시트는 10,000행 이하만 처리할 수 있습니다.');
 const header=rows.findIndex(r=>r.some(v=>clean(v)==='품명')&&r.some(v=>/^(규격|규 격)$/.test(clean(v))));
 if(header<0)return {supported:false,rows,name};
 const headers=rows[header].map(clean);const form=headers.includes('번호')&&header>0;
 const column=(names,fallback)=>{const n=headers.findIndex(v=>names.includes(v));return n<0?fallback:n;};
 const map=form?{name:2,spec:8,unit:11,quantity:16,note:19,location:20,applicant:21,trade:-1,date:-1,manufacturer:-1,dealer:-1}:{name:column(['품명'],2),spec:column(['규격'],3),unit:column(['단위'],4),quantity:column(['수량','청구수량'],5),note:column(['비고','메모'],6),trade:column(['분류','소방·기계 구분'],0),date:column(['날짜','청구일'],1),manufacturer:column(['원자재'],-1),dealer:column(['대리점'],-1),location:column(['작업위치'],-1),applicant:column(['신청자'],-1)};
 // New request forms retain per-row trade outside the printed area.
 if(form&&clean(rows[header+1]?.[22])==='구분')map.trade=22;
 if(form&&headers[19]==='대리점'){map.dealer=19;map.note=-1;}
 if(form&&['메모','비고'].includes(clean(rows[header+1]?.[22])))map.note=22;
 if(form&&['메모','비고'].includes(clean(rows[header+1]?.[23])))map.note=23;
 if(form){const noteColumns=[...new Set([header,header+1].flatMap(index=>(rows[index]||[]).map((value,column)=>['메모','비고'].includes(clean(value).replace(/\s+/g,''))?column:-1).filter(column=>column>=0)))];if(noteColumns.length===1)map.note=noteColumns[0];else if(noteColumns.length>1)throw Error('메모·비고 열이 여러 개입니다. 양식의 열 제목을 확인하세요.');}
 const docNo=form?clean(rows[4]?.[7]):'';const trade=inferRequestTrade(docNo,filename);
 const date=form?excelDate(rows[5]?.[7],wb.Workbook?.WBProps?.date1904):'';
 const candidates=rows.map((r,i)=>({r,i})).filter(({r,i})=>i>header&&clean(r[map.name])&&(!form||typeof r[0]==='number'));
 const warnings=[];
 if(/삭제|재청구|취소/.test(name))warnings.push('삭제·재청구·취소 표기 시트입니다. 기본 제외를 권장합니다.');
 if(form&&candidates.some(({r})=>(r[16]===''||r[16]===undefined)&&typeof r[18]==='number'))warnings.push('청구물량 Q열이 비어 있고 S열에 수량이 있습니다. 원본 확인 후 수량 열을 직접 선택하세요.');
 const md=name.match(/(\d{1,2})월\s*(\d{1,2})일/);if(date&&md&&(Number(date.slice(5,7))!==+md[1]||Number(date.slice(8,10))!==+md[2]))warnings.push('본문 청구일과 시트명 날짜가 다릅니다.');
 return {supported:true,name,rows,map,header,form,docNo,trade,date,candidates,warnings};
}
export function extractRows(info,{map=info.map,trade=info.trade,date=info.date,records=[],filename=''}){
 const byName=(name,role)=>{const a=records.filter(r=>r.kind==='vendor'&&!r.deleted&&clean(r.data.name)===clean(name)&&r.data.roles?.includes(role));return a.length===1?a[0].id:'';};
 const originalColumn=info.rows[info.header].findIndex(h=>clean(h).replace(/\s/g,'')==='원본품명');
 const known=new Set(records.filter(r=>r.kind==='request'&&!r.deleted).map(r=>fingerprint(r.data)));
 return info.candidates.map(({r,i})=>{
  const value=k=>map[k]>=0?r[map[k]]:'';const note=clean(value('note'));const resolved=resolveVendors(note,records);
  const company=resolveColumns(value('manufacturer'),value('dealer'),note,records);
  const d={trade:clean(value('trade'))||trade,date:excelDate(value('date'))||date,name:clean(value('name')),spec:clean(value('spec')),unit:clean(value('unit')),quantity:value('quantity'),...company,location:clean(value('location')),applicant:clean(value('applicant')),note,approvalId:'',documentNumber:info.docNo,source:{file:filename,sheet:info.name,row:i+1},original:{cells:r,quantityColumn:columnName(map.quantity)}};
  if(originalColumn>=0&&clean(r[originalColumn]))d.originalName=clean(r[originalColumn]);
  const issues=[];try{validateRecord('request',d);}catch(e){issues.push(e.message);}if(!d.unit)issues.push('단위 미확인');if(!d.manufacturerId||!d.dealerId)issues.push('업체 연결 미확인');
  const duplicate=known.has(fingerprint(d));return {id:uuid(),data:d,issues,duplicate,selected:!issues.length&&!duplicate};
 });
}
export function buildRequestExport(rows,vendorName){
 const header=['분류','날짜','품명','규격','단위','수량','입고상태','입고수량','미입고수량','원자재','대리점','작업위치','신청자','비고','원본파일','원본시트','원본행','청구상태','취소사유','원본 품명'];
 const body=rows.map(({data:d})=>{const receipt=receiptSummary(d);return [d.trade,d.date,d.name,d.spec,d.unit,d.quantity==null||d.quantity===''?null:Number(d.quantity),receipt.status,receipt.received,receipt.remaining,vendorName(d.manufacturerId)||d.rawManufacturer||'',vendorName(d.dealerId)||d.rawDealer||'',d.location,d.applicant,d.note,d.source?.file||'',d.source?.sheet||'',d.source?.row||'',d.requestCancellation?.active?'청구 취소':'정상',d.requestCancellation?.active?d.requestCancellation.reason:'',d.originalName||d.name];});
 const ws=XLSX.utils.aoa_to_sheet([header,...body]);ws['!cols']=header.map((_,i)=>({wch:[2,3,11,13,14].includes(i)?30:16}));ws['!autofilter']={ref:XLSX.utils.encode_range({s:{r:0,c:0},e:{r:body.length,c:header.length-1}})};const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'청구내역');
 const files=unzipSync(new Uint8Array(XLSX.write(wb,{type:'array',bookType:'xlsx'})));
 // Shade only receipt status cells; explicit RGB avoids automatic black fills.
 let styles=strFromU8(files['xl/styles.xml']);const dxfs='<dxfs count="2"><dxf><font><color rgb="FF000000"/></font><fill><patternFill patternType="solid"><fgColor rgb="FFE2F0D9"/><bgColor rgb="FFE2F0D9"/></patternFill></fill></dxf><dxf><font><color rgb="FF000000"/></font><fill><patternFill patternType="solid"><fgColor rgb="FFFFF2CC"/><bgColor rgb="FFFFF2CC"/></patternFill></fill></dxf></dxfs>';
 styles=styles.replace(/<dxfs[^>]*\/>|<dxfs[^>]*>[\s\S]*?<\/dxfs>/,dxfs);if(!styles.includes('<dxfs'))styles=styles.replace('</styleSheet>',dxfs+'</styleSheet>');files['xl/styles.xml']=strToU8(styles);
 if(body.length){let sheet=strFromU8(files['xl/worksheets/sheet1.xml']);const conditional=`<conditionalFormatting sqref="G2:G${body.length+1}"><cfRule type="expression" dxfId="0" priority="1"><formula>$G2="입고완료"</formula></cfRule><cfRule type="expression" dxfId="1" priority="2"><formula>$G2="일부입고"</formula></cfRule></conditionalFormatting>`;sheet=sheet.replace(/<ignoredErrors|<pageMargins|<\/worksheet>/,match=>conditional+match);files['xl/worksheets/sheet1.xml']=strToU8(sheet);}
 return zipSync(files,{level:6});
}
export function exportRequests(rows,vendorName){
 const bytes=buildRequestExport(rows,vendorName),url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));const link=document.createElement('a');link.href=url;link.download=`자재청구내역_${new Date().toLocaleDateString('sv-SE')}.xlsx`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function exportMaterialTotals(groups,filters){
 const headers=['품명','규격','단위','누적 청구수량(정정반영)','기계','소방','청구 항목 수','수량 미입력 건수','양수 청구수량','음수 정정수량','최초 청구일','최근 청구일'];
 const ws=XLSX.utils.aoa_to_sheet([headers,...groups.map(g=>[g.name,g.spec,g.unit,g.count===g.missing?null:g.total,g.mechanical,g.fire,g.count,g.missing,g.positive,g.adjustment,g.firstDate,g.lastDate])]);ws['!cols']=headers.map((_,i)=>({wch:i===0?32:i===1?24:18}));
 const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'자재별 집계');XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['조건','값'],['검색',filters.q||'전체'],['공종',filters.trade||'전체'],['시작일',filters.start||'전체기간'],['종료일',filters.end||'전체기간'],['집계 기준','동일 품명·규격·단위 / 수량 공란 제외 / 음수 정정 반영']]),'집계조건');XLSX.writeFile(wb,`자재별집계_${new Date().toLocaleDateString('sv-SE')}.xlsx`);
}
export function buildMaterialCartWorkbook({groups,rows,totals},vendorName,projectName){
 const wb=XLSX.utils.book_new();
 const sheets=[['담은 자재', [['품명','규격','단위','총청구수량','기계','소방','청구 항목 수','수량 미확인'],...groups.map(g=>[g.name,g.spec,g.unit,g.count===g.missing?null:g.total,g.mechanical,g.fire,g.count,g.missing])]],['규격별 합계',[['규격','단위','총청구수량','기계','소방','청구 항목 수','수량 미확인'],...totals.map(g=>[g.spec,g.unit,g.count===g.missing?null:g.total,g.mechanical,g.fire,g.count,g.missing])]],['청구내역',[['분류','날짜','품명','규격','단위','수량','원자재','대리점','작업위치','신청자','비고','원본 품명'],...rows.map(({data:d})=>[d.trade,d.date,d.name,d.spec,d.unit,d.quantity==null||d.quantity===''?null:Number(d.quantity),vendorName(d.manufacturerId)||d.rawManufacturer||'',vendorName(d.dealerId)||d.rawDealer||'',d.location,d.applicant,d.note,d.originalName||d.name])]],['조회 기준',[['항목','내용'],['현장',projectName],['기간','전체 기간 (현재 검색 조건과 별도)'],['합계 기준','담은 자재의 동일 규격·단위별 합계 / 미확인 수량 제외 / 음수 조정 반영'],['생성 시각',new Date().toLocaleString('ko-KR')]]]];
 for(const [name,data] of sheets){const ws=XLSX.utils.aoa_to_sheet(data);ws['!cols']=data[0].map(()=>({wch:24}));XLSX.utils.book_append_sheet(wb,ws,name);}return wb;
}
export function exportMaterialCart(data,vendorName,projectName){XLSX.writeFile(buildMaterialCartWorkbook(data,vendorName,projectName),`담은자재_청구내역_${new Date().toLocaleDateString('sv-SE')}.xlsx`);}
