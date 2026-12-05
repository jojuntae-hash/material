import {addReceipt,cancelReceipt,receiptSummary} from './receipts.js';
export function bulkReceiptOps(records,selection,actor,date){
 if(!selection.length)throw Error('입고할 항목을 선택하세요.');
 if(selection.length>500)throw Error('한 번에 500건까지 입고 처리할 수 있습니다.');
 const seen=new Set();
 return selection.map(item=>{
  if(seen.has(item.id))throw Error('선택 항목이 중복되었습니다.');seen.add(item.id);
  const r=records.find(r=>r.id===item.id&&r.kind==='request'&&!r.deleted);
  if(!r||r.version!==item.version)throw Error('선택 항목이 변경되었습니다. 목록에서 다시 선택하세요.');
  if(r.data.requestArchived||r.data.requestCancellation?.active)throw Error('취소·삭제된 청구는 입고 처리할 수 없습니다.');
  const s=receiptSummary(r.data);
  if(s.remaining===null||s.remaining<=0)throw Error('선택 항목에 남은 입고수량이 없거나 수량 미확인인 항목이 있습니다. 전체 처리를 중단했습니다. 선택을 확인하세요.');
  return {id:r.id,kind:r.kind,version:r.version,deleted:false,data:addReceipt(r.data,{quantity:s.remaining,actor,date})};
 });
}



export function bulkCancelReceiptOps(records,selection,actor,reason=''){
 if(!selection.length)throw Error('입고 취소할 항목을 선택하세요.');
 if(selection.length>500)throw Error('한 번에 500건까지 처리할 수 있습니다.');
 const seen=new Set();
 return selection.map(item=>{
  if(seen.has(item.id))throw Error('선택 항목이 중복되었습니다.');seen.add(item.id);
  const r=records.find(r=>r.id===item.id&&r.kind==='request'&&!r.deleted);
  if(!r||r.version!==item.version)throw Error('선택 항목이 변경되었습니다. 목록에서 다시 선택하세요.');
  if(r.data.requestArchived||r.data.requestCancellation?.active)throw Error('취소·삭제된 청구는 처리할 수 없습니다.');
  const active=receiptSummary(r.data).active;
  if(!active.length)throw Error('선택 항목에 미입고 항목이 있습니다. 전체 처리를 중단했습니다. 선택을 확인하세요.');
  const data=active.reduce((data,event)=>cancelReceipt(data,{receiptId:event.id,actor,reason}),r.data);
  return {id:r.id,kind:r.kind,version:r.version,deleted:false,data};
 });
}
