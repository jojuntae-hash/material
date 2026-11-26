import {fingerprint} from './core.js';
export function markUploadDuplicates(queue,records){
 const seen=new Set(records.filter(r=>r.kind==='request'&&!r.deleted).map(r=>fingerprint(r.data)));
 for(const item of queue)for(const row of item.rows||[]){const key=fingerprint(row.data),duplicate=seen.has(key);if(duplicate&&!row.duplicate)row.selected=false;row.duplicate=duplicate;seen.add(key);}
}
export function uploadQueueSummary(queue){
 const rows=queue.flatMap(item=>item.rows||[]);
 return {selected:rows.filter(r=>r.selected).length,pending:rows.filter(r=>!r.selected).length,ready:queue.length>0&&queue.every(item=>!item.wb||item.confirmed&&item.info?.supported),duplicates:rows.filter(r=>r.selected&&r.duplicate).length};
}
