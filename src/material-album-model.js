export const ALBUM_TYPE='material-photo';
export const CATEGORY_TYPE='material-photo-categories';
export const MAX_ALBUM_PHOTOS=12;
export function albumPhotos(data){
 if(Array.isArray(data.photos))return data.photos;
 return data.photo&&data.thumbnail?[{photo:data.photo,thumbnail:data.thumbnail}]:[];
}
export const DEFAULT_CATEGORIES=[{id:'pipe',name:'배관·이음관'},{id:'valve',name:'밸브'},{id:'equipment',name:'기기·장비'},{id:'consumable',name:'소모품'},{id:'other',name:'기타'}];
export function validateAlbum(data){
 if(!String(data.name||'').trim()||data.name.length>120)throw Error('자재명은 1~120자로 입력하세요.');
 if(String(data.spec||'').length>200||String(data.note||'').length>2000)throw Error('규격 또는 메모가 너무 깁니다.');
 if(data.photos!==undefined&&!Array.isArray(data.photos))throw Error('사진 목록 형식을 확인하세요.');
 const photos=albumPhotos(data);
 if(!photos.length)throw Error('자재사진을 추가하세요.');
 if(photos.length>MAX_ALBUM_PHOTOS)throw Error(`사진은 자재당 최대 ${MAX_ALBUM_PHOTOS}장입니다.`);
 if(photos.some(p=>!p?.photo?.id||!p?.thumbnail?.id))throw Error('사진 정보를 확인하세요.');
}
export function albumPage(records,{query='',category='all',sort='newest',page=1,pageSize=24}={}){
 const tokens=query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
 const rows=records.filter(r=>r.kind==='batch'&&!r.deleted&&r.data.type===ALBUM_TYPE&&!r.data.archived).filter(r=>(category==='all'||(r.data.category||'')===category)&&tokens.every(t=>[r.data.name,r.data.spec,r.data.note].join(' ').toLocaleLowerCase().includes(t)));
 const collator=new Intl.Collator('ko',{numeric:true});rows.sort((a,b)=>sort==='name'?collator.compare(a.data.name,b.data.name)||a.id.localeCompare(b.id):String(b.data.createdAt||b.updated_at||'').localeCompare(String(a.data.createdAt||a.updated_at||''))||a.id.localeCompare(b.id));
 const size=[24,48,96].includes(Number(pageSize))?Number(pageSize):24,pages=Math.max(1,Math.ceil(rows.length/size)),current=Math.min(pages,Math.max(1,Number(page)||1));
 return {rows:rows.slice((current-1)*size,current*size),total:rows.length,pages,page:current,pageSize:size};
}
