import {esc as e,uuid} from './core.js';
import {albumPage,validateAlbum,ALBUM_TYPE,CATEGORY_TYPE,DEFAULT_CATEGORIES,albumPhotos,MAX_ALBUM_PHOTOS} from './material-album-model.js';
import './material-album.css';
let getStore,render,notice,dialog,closeDialog,query='',category='all',sort='newest',page=1,pageSize=24,scope='',draft=null,busy=false,imageGeneration=0,observer,detailIndex=0;
const imageCache=new Map();
const picture='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 5-5 4 4 4-6 5 7"/></svg>';
const button=(text,action,extra='')=>`<button type="button" class="btn secondary" data-album="${action}" ${extra}>${text}</button>`;
const store=()=>getStore();
const editable=()=>store().role!=='viewer'&&!store().recordsPartial;
const context=()=>[store().mode,store().projectId,store().session?.user?.id||'local'].join(':');
const categoryRecord=()=>store().records.find(r=>r.kind==='batch'&&!r.deleted&&r.data.type===CATEGORY_TYPE);
const categories=()=>categoryRecord()?.data.categories||DEFAULT_CATEGORIES;
const categoryName=id=>categories().find(c=>c.id===id)?.name||'미분류';
const items=()=>store().records.filter(r=>r.kind==='batch'&&!r.deleted&&r.data.type===ALBUM_TYPE&&!r.data.archived);
const find=id=>items().find(r=>r.id===id);
function releaseImages(){imageGeneration++;observer?.disconnect();for(const url of imageCache.values())URL.revokeObjectURL(url);imageCache.clear();}
function sync(){if(scope!==context()){scope=context();query='';category='all';page=1;disposeDraft();detailIndex=0;releaseImages();}}
function pager(result){return `<nav class="album-pagination" aria-label="자재사진 페이지 이동"><span>${result.total?`${(result.page-1)*result.pageSize+1}–${Math.min(result.page*result.pageSize,result.total)} / ${result.total}개`:'0개'}</span><div>${button('이전','page',`data-page="${result.page-1}" ${result.page===1?'disabled':''}`)}${Array.from({length:Math.min(5,result.pages)},(_,i)=>Math.min(Math.max(1,result.page-2),Math.max(1,result.pages-4))+i).map(n=>`<button type="button" class="btn ${n===result.page?'primary':'secondary'}" data-album="page" data-page="${n}" ${n===result.page?'aria-current="page"':''}>${n}</button>`).join('')}${button('다음','page',`data-page="${result.page+1}" ${result.page===result.pages?'disabled':''}`)}</div><form id="album-jump"><input type="number" name="page" min="1" max="${result.pages}" value="${result.page}" aria-label="이동할 페이지" required><span>/ ${result.pages}</span><button class="btn secondary">이동</button></form></nav>`;}
export function albumView(){sync();const all=items(),result=albumPage(store().records,{query,category,sort,page,pageSize});page=result.page;
 return `<section class="material-album"><header class="album-heading"><div><h1>자재사진 <span class="count">${all.length}</span></h1><p>이름이 떠오르지 않을 때, 사진으로 찾아보세요.</p></div><div>${editable()?button('종류 관리','categories')+`<button type="button" class="btn primary" data-album="new">＋ 자재 등록</button>`:''}</div></header><div class="album-filter panel"><form id="album-search"><label class="album-search"><span class="sr-only">자재사진 검색</span><input type="search" name="query" value="${e(query)}" placeholder="자재명, 규격, 메모 검색"><button class="btn secondary">검색</button></label></form><div class="album-category-list" aria-label="자재 종류">${[{id:'all',name:'전체'},{id:'',name:'미분류'},...categories()].map(c=>`<button type="button" data-album="category" data-category="${e(c.id)}" class="${category===c.id?'selected':''}" aria-pressed="${category===c.id}">${e(c.name)} <span>${all.filter(r=>c.id==='all'||(r.data.category||'')===c.id).length}</span></button>`).join('')}</div></div><div class="album-controls"><b>${query||category!=='all'?'검색 결과':'전체 자재'} <span>${result.total}개</span></b><div><label>정렬<select id="album-sort"><option value="newest" ${sort==='newest'?'selected':''}>최근 등록순</option><option value="name" ${sort==='name'?'selected':''}>자재명순</option></select></label><label>표시<select id="album-page-size">${[24,48,96].map(n=>`<option value="${n}" ${pageSize===n?'selected':''}>${n}개씩</option>`).join('')}</select></label></div></div>${result.total?`<div class="album-grid">${result.rows.map(r=>`<button type="button" class="album-card" data-album="detail" data-id="${e(r.id)}" aria-label="${e(r.data.name)} 상세보기"><span class="album-thumb">${picture}<img data-album-image="${e(r.id)}" alt="${e(r.data.name)}" loading="lazy" decoding="async"></span>${albumPhotos(r.data).length>1?`<span class="album-photo-count">사진 ${albumPhotos(r.data).length}장</span>`:''}<span class="album-card-copy"><small>${e(categoryName(r.data.category))}</small><strong>${e(r.data.name)}</strong><span>${e(r.data.spec||'규격 미등록')}</span></span></button>`).join('')}</div>${pager(result)}`:`<div class="album-empty panel">${picture}<h2>${all.length?'검색된 자재가 없습니다.':'나만의 자재 사진첩을 시작하세요'}</h2><p>${all.length?'다른 검색어나 종류를 선택해 보세요.':'사진과 이름을 기록해 두면 다음에 쉽게 찾을 수 있습니다.'}</p>${all.length?button('검색 초기화','reset'):editable()?`<button type="button" class="btn primary" data-album="new">첫 자재 등록</button>`:''}</div>`}<p class="album-footnote">사진은 저장 모드에 따라 현재 브라우저 또는 현장 공유 저장소에 보관됩니다.</p></section>`;
}
export function attachAlbum(){const generation=++imageGeneration;observer?.disconnect();let running=0;const queue=[];
 const pump=()=>{while(running<3&&queue.length){const img=queue.shift();running++;loadImage(img,generation).finally(()=>{running--;pump();});}};
 observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){observer.unobserve(entry.target);queue.push(entry.target);}pump();},{rootMargin:'150px'});
 document.querySelectorAll('[data-album-image]').forEach(img=>observer.observe(img));
}
async function loadImage(img,generation=imageGeneration,full=false,override=null){
 if(!img)return;const r=find(img.dataset.albumImage);if(!r)return;
 const index=Number(img.dataset.albumIndex||0),entry=albumPhotos(r.data)[index]||albumPhotos(r.data)[0],meta=override||(full?entry?.photo:entry?.thumbnail);
 if(!meta?.id)return;const key=meta.id,imageScope=context();
 const valid=()=>imageScope===context()&&img.isConnected&&Number(img.dataset.albumIndex||0)===index&&(full||generation===imageGeneration);
 try{let url=imageCache.get(key);if(!url){const bytes=await store().getFile(meta);if(!valid())return;url=URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}));if(imageCache.size>=120){const first=imageCache.keys().next().value;URL.revokeObjectURL(imageCache.get(first));imageCache.delete(first);}imageCache.set(key,url);}if(valid()){img.src=url;img.classList.add('loaded');img.parentElement.classList.remove('image-error');}}
 catch{if(valid()){img.parentElement.classList.add('image-error');img.alt='사진을 불러오지 못했습니다';}}
}
function selectDetailPhoto(id,index){
 const r=find(id),root=document.querySelector('.album-detail');if(!r||!root||root.dataset.id!==id)return;const photos=albumPhotos(r.data);if(!photos.length)return;
 detailIndex=(index+photos.length)%photos.length;const img=root.querySelector('.album-detail-photo img');img.dataset.albumIndex=detailIndex;img.classList.remove('loaded');img.removeAttribute('src');img.alt=`${r.data.name} 사진 ${detailIndex+1}`;
 const count=root.querySelector('.album-detail-count');if(count)count.textContent=`${detailIndex+1} / ${photos.length}`;
 for(const b of root.querySelectorAll('[data-album=detail-photo]'))b.setAttribute('aria-pressed',String(Number(b.dataset.index)===detailIndex));loadImage(img,imageGeneration,true);
}
function openDetail(id){const r=find(id);if(!r)return;const d=r.data,photos=albumPhotos(d);detailIndex=0;
 dialog(`<div class="modal-body album-detail" data-id="${e(id)}"><div class="album-detail-photo">${picture}<img data-album-image="${e(id)}" data-album-index="0" alt="${e(d.name)} 사진 1"></div>${photos.length>1?`<div class="album-detail-navigation">${button('← 이전','previous-photo',`data-id="${e(id)}" aria-label="이전 사진"`)}<span class="album-detail-count" aria-live="polite">1 / ${photos.length}</span>${button('다음 →','next-photo',`data-id="${e(id)}" aria-label="다음 사진"`)}</div><div class="album-detail-thumbs" aria-label="자재 사진 선택">${photos.map((_,i)=>`<button type="button" data-album="detail-photo" data-id="${e(id)}" data-index="${i}" aria-label="${i+1}번 사진 보기" aria-pressed="${i===0}"><img data-album-image="${e(id)}" data-album-index="${i}" alt="${i+1}번 사진"></button>`).join('')}</div>`:''}<small>${e(categoryName(d.category))}</small><h2>${e(d.name)}</h2><p>${e(d.spec||'규격 미등록')}</p>${d.note?`<p class="album-detail-note">${e(d.note)}</p>`:''}<div class="dialog-actions">${editable()?button('수정','edit',`data-id="${e(id)}"`)+button('삭제','delete',`data-id="${e(id)}"`):''}${button('닫기','close')}</div></div>`,true);
 loadImage(document.querySelector('.album-detail-photo img'),imageGeneration,true);document.querySelectorAll('.album-detail-thumbs img').forEach(img=>loadImage(img));
}
function disposeDraft(){for(const entry of draft?.photos||[])if(entry.preview)URL.revokeObjectURL(entry.preview);draft=null;}
function renderDraftPhotos(){
 if(!draft)return;const container=document.querySelector('#album-draft-preview');if(!container)return;
 container.innerHTML=draft.photos.map((entry,i)=>`<div class="album-draft-tile"><div class="album-draft-image"><img ${entry.preview?`src="${entry.preview}"`:`data-album-image="${e(draft.id)}" data-album-index="${i}"`} alt="${i+1}번 사진">${i===0?'<span>대표사진</span>':''}</div><div class="album-draft-actions">${button(i===0?'대표':'대표로','cover-photo',`data-index="${i}" aria-label="${i+1}번 사진을 대표사진으로 지정" title="대표사진으로 지정" ${i===0?'disabled':''}`)}${button('삭제','remove-photo',`data-index="${i}" aria-label="${i+1}번 사진 삭제"`)}</div></div>`).join('')||picture;
 draft.photos.forEach((entry,i)=>{if(!entry.preview)loadImage(container.querySelector(`[data-album-index="${i}"]`),imageGeneration,false,entry.thumbnail);});
 document.querySelector('#album-photo-status').textContent=`${draft.photos.length} / ${MAX_ALBUM_PHOTOS}장 준비 · 첫 사진이 대표사진입니다.`;
}
function openEditor(id=''){
 disposeDraft();const r=id?find(id):null;if(id&&!r)return;draft={id:r?.id||'',version:r?.version||0,existing:r?.data||{},scope:context(),photos:albumPhotos(r?.data||{}).map(entry=>({...entry})),processing:false};const d=draft.existing;
 dialog(`<div class="modal-body album-editor"><h2>${r?'자재 수정':'자재 등록'}</h2><p>여러 방향에서 찍은 사진을 한 자재에 모아 보관하세요. 첫 사진이 대표사진입니다.</p><form id="album-form"><div class="album-editor-layout"><div><div id="album-drop" class="album-drop" tabindex="0" role="group" aria-label="사진 추가. 여러 파일을 끌어놓거나 Ctrl+V로 붙여넣으세요"><div id="album-draft-preview"></div><b>사진을 끌어다 놓으세요</b><small>또는 여러 파일 선택 · Ctrl+V 붙여넣기</small><button type="button" class="btn secondary album-file-label" data-album="choose-photo">사진 파일 추가</button><input type="file" id="album-file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden><span>최대 ${MAX_ALBUM_PHOTOS}장 · 장당 15MB 이하 · 저장 시 크기 조정</span></div><div class="album-photo-actions"><span id="album-photo-status" role="status"></span></div></div><div><label>자재명 <span class="required-mark">필수</span><input name="name" value="${e(d.name||'')}" maxlength="120" required placeholder="예: 그루브 엘보"></label><label>종류<select name="category"><option value="">미분류</option>${categories().map(c=>`<option value="${e(c.id)}" ${d.category===c.id?'selected':''}>${e(c.name)}</option>`).join('')}</select></label><label>규격 <small>선택</small><input name="spec" value="${e(d.spec||'')}" maxlength="200" placeholder="예: 80A · 90도"></label><label>메모 <small>선택</small><textarea name="note" maxlength="2000" rows="3" placeholder="용도나 기억할 특징을 적어 주세요.">${e(d.note||'')}</textarea></label></div></div><p id="album-form-error" class="album-form-error" role="alert"></p><div class="dialog-actions">${button('취소','close')}<button type="submit" class="btn primary">${r?'수정 저장':'자재 저장'}</button></div></form></div>`,true);
 draft.form=document.querySelector('#album-form');draft.form.addEventListener('input',ev=>ev.currentTarget.dataset.dirty='yes');renderDraftPhotos();
}
async function preparePhoto(file){
 if(!file||!/^image\/(jpeg|png|webp|avif)$/.test(file.type))throw Error('JPG, PNG, WEBP, AVIF 사진을 선택하세요.');if(file.size>15*1024*1024)throw Error('사진은 장당 15MB 이하로 선택하세요.');
 const bitmap=await createImageBitmap(file);try{if(bitmap.width*bitmap.height>80e6)throw Error('사진 해상도가 너무 큽니다. 크기를 줄여 주세요.');
 const resize=async max=>{const ratio=Math.min(1,max/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('사진 변환에 실패했습니다.')),'image/jpeg',max===360?.78:.86));};
 const [photoBlob,thumbnailBlob]=await Promise.all([resize(1600),resize(360)]);return {photoBlob,thumbnailBlob,preview:URL.createObjectURL(thumbnailBlob)};
 }finally{bitmap.close();}
}
async function processPhotos(files){
 const current=draft;if(!current||!editable()||context()!==current.scope||!files.length)return;
 if(busy||current.processing){notice('사진 처리 또는 저장 중입니다. 잠시 기다려 주세요.');return;}
 if(current.photos.length+files.length>MAX_ALBUM_PHOTOS){notice(`한 자재에 최대 ${MAX_ALBUM_PHOTOS}장까지 추가할 수 있습니다.`,true);return;}
 current.processing=true;current.form.querySelector('[type=submit]').disabled=true;const errors=[];let added=0;
 try{for(const [index,file] of files.entries()){
  if(draft!==current||context()!==current.scope||!current.form.isConnected)return;
  document.querySelector('#album-photo-status').textContent=`사진 처리 중… ${index+1} / ${files.length}`;
  try{const entry=await preparePhoto(file);if(draft!==current||context()!==current.scope||!current.form.isConnected){URL.revokeObjectURL(entry.preview);return;}current.photos.push(entry);current.form.dataset.dirty='yes';added++;}catch(error){errors.push(`${file.name||'사진'}: ${error.message}`);}
 }}finally{current.processing=false;if(draft===current&&current.form.isConnected){renderDraftPhotos();current.form.querySelector('[type=submit]').disabled=false;document.querySelector('#album-form-error').textContent=errors.length?`${added}장 추가됨. ${errors.join(' / ')}`:'';}}
}
async function saveEditor(form){
 const current=draft,s=store();if(!current||current.processing)throw Error('사진 처리가 끝난 뒤 저장하세요.');const sameContext=()=>draft===current&&context()===current.scope&&form.isConnected;
 if(!sameContext())throw Error('현장이 변경되었습니다. 다시 등록해 주세요.');const fd=new FormData(form),data={...current.existing,type:ALBUM_TYPE,name:String(fd.get('name')).trim(),spec:String(fd.get('spec')).trim(),note:String(fd.get('note')).trim(),category:String(fd.get('category')),createdAt:current.existing.createdAt||new Date().toISOString()};
 validateAlbum({...data,photos:current.photos.map(entry=>({photo:entry.photo||{id:'pending'},thumbnail:entry.thumbnail||{id:'pending'}}))});const ops=[],photos=[];
 for(const entry of current.photos){
  if(!sameContext())throw Error('현장이 변경되었습니다. 다시 등록해 주세요.');
  if(!entry.photo){entry.photo=await s.putFile(new File([entry.photoBlob],'material.jpg',{type:'image/jpeg'}),'material-photo');}
  if(!sameContext())throw Error('현장이 변경되었습니다. 다시 등록해 주세요.');
  if(!entry.thumbnail){entry.thumbnail=await s.putFile(new File([entry.thumbnailBlob],'thumbnail.jpg',{type:'image/jpeg'}),'material-thumbnail');}
  if(!sameContext())throw Error('현장이 변경되었습니다. 다시 등록해 주세요.');
  photos.push({photo:entry.photo,thumbnail:entry.thumbnail});
  if(entry.photoBlob)ops.push(...[entry.photo,entry.thumbnail].map(meta=>({id:meta.id,kind:'file',data:meta,version:0,deleted:false})));
 }
 data.photos=photos;data.photo=photos[0].photo;data.thumbnail=photos[0].thumbnail;validateAlbum(data);
 ops.push({id:current.id||uuid(),kind:'batch',data,version:current.version,deleted:false});await s.apply(ops,current.id?'자재사진 수정':'자재사진 등록','자재사진 관리');form.dataset.dirty='no';closeDialog(true);disposeDraft();releaseImages();render();notice('자재사진을 저장했습니다.');
}
function showCategories(){dialog(`<div class="modal-body album-category-manager"><h2>종류 관리</h2><p>종류를 삭제해도 자재는 지워지지 않고 미분류로 이동합니다.</p><form id="album-category-add"><label>새 종류<input name="name" maxlength="40" required placeholder="예: 계측기"></label><button class="btn primary">종류 추가</button></form>${categories().map(c=>`<form class="album-category-row" data-category="${e(c.id)}"><input name="name" aria-label="종류 이름" maxlength="40" value="${e(c.name)}" required><span>${items().filter(r=>r.data.category===c.id).length}개</span><button class="btn secondary">이름 변경</button>${button('삭제','category-delete',`data-category="${e(c.id)}"`)}</form>`).join('')}<div class="dialog-actions">${button('완료','close')}</div></div>`,true);}
async function saveCategories(next,extra=[]){const r=categoryRecord();await store().apply([...extra,{id:r?.id||uuid(),kind:'batch',version:r?.version||0,deleted:false,data:{type:CATEGORY_TYPE,categories:next}}],'자재사진 종류 관리','자재사진 분류 변경');category='all';page=1;render();showCategories();}
async function run(fn){if(busy){notice('저장이 진행 중입니다. 잠시 기다려 주세요.');return;}busy=true;document.querySelectorAll('#album-form button[type=submit]').forEach(el=>el.disabled=true);try{if(!editable())throw Error('편집 권한과 전체 데이터 로딩을 확인하세요.');await fn();}catch(error){const status=document.querySelector('#album-form-error');if(status)status.textContent=error.message;else notice(error.message,true);}finally{busy=false;document.querySelectorAll('#album-form button[type=submit]').forEach(el=>el.disabled=!!draft?.processing);}}
export function setupAlbum(options){({getStore,render,notice,dialog,closeDialog}=options);
 document.addEventListener('close',ev=>{if(draft?.form&&ev.target.contains(draft.form))disposeDraft();},true);
 document.addEventListener('keydown',ev=>{const detail=document.querySelector('.album-detail');if(!detail||ev.altKey||ev.ctrlKey||ev.metaKey||ev.target.matches('input,textarea,select')||!['ArrowLeft','ArrowRight'].includes(ev.key))return;ev.preventDefault();selectDetailPhoto(detail.dataset.id,detailIndex+(ev.key==='ArrowLeft'?-1:1));});
 document.addEventListener('click',ev=>{const el=ev.target.closest('[data-album]');if(!el)return;const action=el.dataset.album,id=el.dataset.id;
 if(action==='close'){if(busy||draft?.processing){notice('저장 또는 사진 처리가 끝날 때까지 기다려 주세요.');return;}closeDialog();return;}
 if(action==='category'){category=el.dataset.category;page=1;releaseImages();render();}
 if(action==='reset'){category='all';query='';page=1;render();}
 if(action==='page'){page=Number(el.dataset.page);releaseImages();render();document.querySelector('.album-controls')?.scrollIntoView({block:'start'});}
 if(action==='detail')openDetail(id);if(action==='previous-photo')selectDetailPhoto(id,detailIndex-1);if(action==='next-photo')selectDetailPhoto(id,detailIndex+1);if(action==='detail-photo')selectDetailPhoto(id,Number(el.dataset.index));if(action==='choose-photo')document.getElementById('album-file')?.click();
 if(['new','edit','categories'].includes(action)&&!editable()){notice('편집 권한이 필요합니다.',true);return;}
 if(action==='new')openEditor();if(action==='edit')openEditor(id);if(action==='categories')showCategories();
 if(['remove-photo','cover-photo'].includes(action)&&draft&&!busy&&!draft.processing){const index=Number(el.dataset.index);if(!Number.isInteger(index)||index<0||index>=draft.photos.length)return;if(action==='remove-photo'){const [removed]=draft.photos.splice(index,1);if(removed.preview)URL.revokeObjectURL(removed.preview);}else draft.photos.unshift(...draft.photos.splice(index,1));draft.form.dataset.dirty='yes';renderDraftPhotos();}
 if(action==='delete')run(async()=>{const r=find(id);if(!r)return;if(!confirm(`‘${r.data.name}’ 자재사진을 삭제할까요?`))return;await store().save('batch',r.id,{...r.data,archived:true},r.version,'자재사진 삭제','자재사진 보관');closeDialog();releaseImages();render();notice('자재사진을 삭제했습니다.');});
 if(action==='category-delete')run(async()=>{const cat=el.dataset.category;if(!confirm('이 종류를 삭제하고 소속 자재를 미분류로 옮길까요?'))return;const extra=items().filter(r=>r.data.category===cat).map(r=>({id:r.id,kind:'batch',version:r.version,deleted:false,data:{...r.data,category:''}}));await saveCategories(categories().filter(c=>c.id!==cat),extra);});
 });
 document.addEventListener('submit',ev=>{const form=ev.target;if(form.id==='album-search'){ev.preventDefault();query=String(new FormData(form).get('query')||'');page=1;releaseImages();render();}
 if(form.id==='album-jump'){ev.preventDefault();if(!form.reportValidity())return;page=Number(new FormData(form).get('page'));releaseImages();render();document.querySelector('.album-controls')?.scrollIntoView({block:'start'});}
 if(form.id==='album-form'){ev.preventDefault();run(()=>saveEditor(form));}
 if(form.id==='album-category-add'||form.matches('.album-category-row')){ev.preventDefault();run(async()=>{const name=String(new FormData(form).get('name')||'').trim();if(!name||name.length>40)throw Error('종류 이름을 1~40자로 입력하세요.');const id=form.dataset.category;if(categories().some(c=>c.name.toLocaleLowerCase()===name.toLocaleLowerCase()&&c.id!==id))throw Error('같은 이름의 종류가 있습니다.');const next=id?categories().map(c=>c.id===id?{...c,name}:c):[...categories(),{id:uuid(),name}];await saveCategories(next);});}
 });
 document.addEventListener('change',ev=>{if(ev.target.id==='album-file'&&ev.target.files[0]){processPhotos([...ev.target.files]);ev.target.value='';}if(ev.target.id==='album-sort'){sort=ev.target.value;page=1;releaseImages();render();}if(ev.target.id==='album-page-size'){pageSize=Number(ev.target.value);page=1;releaseImages();render();}});
 document.addEventListener('dragover',ev=>{const zone=ev.target.closest('#album-drop');if(zone){ev.preventDefault();zone.classList.add('drag-over');}});
 document.addEventListener('dragleave',ev=>{const zone=ev.target.closest('#album-drop');if(zone&&!zone.contains(ev.relatedTarget))zone.classList.remove('drag-over');});
 document.addEventListener('drop',ev=>{const zone=ev.target.closest('#album-drop');if(!zone)return;ev.preventDefault();zone.classList.remove('drag-over');const files=[...ev.dataTransfer.files];processPhotos(files);});
 document.addEventListener('paste',ev=>{if(!document.querySelector('#album-form'))return;if(document.activeElement?.matches('input[type=text],textarea')&&!Array.from(ev.clipboardData?.items||[]).some(x=>x.kind==='file'))return;const files=[...(ev.clipboardData?.items||[])].filter(x=>x.kind==='file'&&x.type.startsWith('image/')).map(x=>x.getAsFile());if(files.length){ev.preventDefault();processPhotos(files.filter(Boolean));}});
}

export function canLeaveAlbum(){if(busy||draft?.processing){notice('사진 처리 또는 저장이 끝난 뒤 이동하세요.');return false;}const form=document.querySelector('#album-form');const leave=!form||form.dataset.dirty!=='yes'||confirm('저장하지 않은 자재사진 입력을 닫고 이동할까요?');if(leave)disposeDraft();return leave;}

export function canCloseAlbum(){if(busy||draft?.processing){notice('사진 처리 또는 저장이 끝날 때까지 기다려 주세요.');return false;}return true;}
