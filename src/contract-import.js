import * as XLSX from 'xlsx';
import {parseContractSheets,validateContract} from './contract-model.js';
import {sha256} from './core.js';
export async function readContractFiles(files){
 if(!files.length||files.length>2)throw Error('기계·소방 파일을 최대2개 선택하세요.');
 if(files.some(f=>f.size>40*1024*1024))throw Error('파일당40MB 이하만 지원합니다.');
 const datasets=[];
 for(const file of files){
  if(/\.json$/i.test(file.name)){
   if(files.length!==1)throw Error('내역 JSON은 한 개만 선택하세요.');const value=JSON.parse(await file.text());const list=Array.isArray(value)?value:[value];for(const d of list)datasets.push(validateContract(d));continue;
  }
  if(!/\.xls[xm]$/i.test(file.name))throw Error('.xlsx, .xlsm 또는 내역 JSON만 지원합니다.');
  const bytes=await file.arrayBuffer(),hash=await sha256(bytes);const wb=XLSX.read(bytes,{type:'array',sheets:['총괄표','총괄집계표','내역서'],sheetRows:10005,cellFormula:false,bookVBA:false});const sheets={};for(const n of ['총괄표','총괄집계표','내역서'])if(wb.Sheets[n])sheets[n]=XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,defval:null,blankrows:true});
  datasets.push(parseContractSheets(sheets,file.name,hash));
 }
 if(!datasets.length||datasets.length>2||new Set(datasets.map(d=>d.trade)).size!==datasets.length)throw Error('같은 공종 파일을 중복 선택할 수 없습니다.');return datasets;
}
export function contractWorkbook(datasets,groups,{individual=false}={}){
 const wb=XLSX.utils.book_new();
 const tables=[[individual?'개별내역':'품목합산',[['공종','품명','규격','단위','합계수량','수량미확인행','재료비','노무비','경비','합계금액','공사수','원본행수'],...groups.map(g=>[g.trade,g.name,g.spec,g.unit,g.unknown===g.count?null:g.quantity,g.unknown,g.materialAmount,g.laborAmount,g.expenseAmount,g.amount,g.sectionCount,g.count])]],['공사별원본',[['공종','공사코드','공사명','품명','규격','단위','수량','재료단가','노무단가','경비단가','재료금액','노무금액','경비금액','합계금액','비고','원본파일','시트','행'],...groups.flatMap(g=>g.rows.map(r=>[g.trade,r.code,r.section,r.name,r.spec,r.unit,r.quantity,r.materialUnit,r.laborUnit,r.expenseUnit,r.materialAmount,r.laborAmount,r.expenseAmount,r.amount,r.note,r.sourceName,r.sheet,r.sourceRow]))]],['전체계약요약',[['공종','직접공사비','간접공사비','전체계약금액','부가세','원본파일'],...datasets.map(d=>[d.trade,d.totals.direct,d.totals.indirect,d.totals.total,'별도',d.sourceName])]]];
 for(const [name,rows] of tables){const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=rows[0].map((_,i)=>({wch:i===1||i===2?28:18}));ws['!autofilter']={ref:ws['!ref']};XLSX.utils.book_append_sheet(wb,ws,name);}return wb;
}
export {XLSX};
