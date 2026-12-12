import {receiptSummary} from './receipts.js';
export function receiptSelection(records,ids,cancel=false){
 const selected=new Set(ids);
 const rows=records.filter(r=>selected.has(r.id)&&r.kind==='request'&&!r.deleted&&!r.data.requestArchived&&!r.data.requestCancellation?.active);
 if(rows.length!==selected.size)throw Error('선택한 항목이 삭제되거나 취소되었습니다. 목록에서 다시 선택하세요.');
 return rows.filter(r=>{const s=receiptSummary(r.data);return cancel?s.received>0:s.remaining!==null&&s.remaining>0;}).map(r=>({id:r.id,version:r.version}));
}
export function revealActiveMenu(nav,active){
 if(!nav||!active)return;
 const bounds=nav.getBoundingClientRect(),item=active.getBoundingClientRect();
 if(item.left<bounds.left)nav.scrollLeft-=bounds.left-item.left;
 else if(item.right>bounds.right)nav.scrollLeft+=item.right-bounds.right;
}
