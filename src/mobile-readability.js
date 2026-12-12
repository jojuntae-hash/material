/** Add mobile field captions without duplicating or hiding the underlying values. */
export function labelReadableTables(root=document){
 for(const table of root.querySelectorAll('.contract-table:not(.contract-section-table),.aggregate-table,.aggregate-history')){
  const labels=[...table.querySelectorAll('thead tr:first-child th')].map((th,i)=>th.textContent.replace(/[↑↓↕]/g,'').trim()||(i===0?'선택':'상세'));
  for(const row of table.querySelectorAll('tbody tr')){
   if(row.querySelector('[colspan]'))continue;
   [...row.children].forEach((cell,i)=>{cell.dataset.mobileLabel=labels[i]||'';});
   const cells=[...row.children],unit=cells.find(c=>c.dataset.mobileLabel==='단위')?.textContent.trim();
   if(unit)for(const cell of cells)if(['수량','합계수량','총청구수량'].includes(cell.dataset.mobileLabel))cell.dataset.mobileUnit=unit;
  }
 }
}
