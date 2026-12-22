/* AssiFit production server sync v2
 * Login-first restore from serverDataV2/v2.
 * Existing appState/h8 is intentionally not read.
 *
 * 2026-12-22 수정:
 *  - getMessageStatuses: 팝빌 실제 발송 결과(완료·실패·미발송·대기·취소) 조회 Cloud Function(getAssifitMessageStatuses) 연결.
 *
 * 2026-12-21 수정:
 *  - onLogin에서 복구 후 ready=false로 고착되어 저장이 영구 차단되던 문제 수정(복구 후 1회만 새로고침).
 *  - 로그인 시 서버 스냅샷과 로컬을 비교해, 서버에 없는 로컬 최신 데이터(예약·설정·고객 등)를 덮어쓰지 않고 먼저 올린다.
 *  - 매 저장마다 6,526명 고객을 전부 다시 쓰지 않도록 엔티티 해시 인덱스를 두고 변경분만 배치로 저장.
 *  - 저장 완료 후 markerKey(user.uid)를 새 토큰으로 갱신해 다음 로그인 때 불필요한 복구·새로고침이 돌지 않게 함.
 *
 * 2026-12-21 용량 최적화(iOS Safari localStorage 5MB 한도 대응):
 *  - readAll/readEntity가 Firestore 내부 메타(_schemaVersion, _migrationId, _savedAt, _chunked, _chunkCount, _bytes)를
 *    제거한 뒤 돌려준다(stripServerMeta). 해시 계산도 같은 기준이라 index가 어긋나지 않는다.
 *  - customers는 복구·해시 시 빈 문자열/null/빈 배열·빈 객체 필드를 정리한다(compactCustomer).
 *  - assifit.serverDataV2.index.<uid>는 IndexedDB 우선 저장(실패 시 localStorage 폴백)으로 옮겨
 *    localStorage 5MB 한도를 예약·고객 데이터에 온전히 확보한다.
 *  - restore는 저장 전 보조 캐시를 정리하고, QuotaExceededError 등 오류를 console.warn으로 자세히 남긴다.
 *  - 저장 시 설정·예약·변경분 고객·meta/current를 한 배치로 묶어 Firestore 왕복을 줄인다(1초 이내 저장).
 *
 * 2026-12-21 fast-path 누락 방어:
 *  - marker·index가 일치해도 로컬 고객/예약 수가 서버 meta.counts보다 적으면(과거 iOS 5MB 한도 복구 실패 등)
 *    fast-path로 건너뛰지 않고 스냅샷 비교·전체 복구 경로로 진행한다.
 *  - 병합 복구(restore)가 실패(throw)하면 marker·index를 지워 다음 로그인에서 fast-path로 건너뛰지 않게 한다.
 */
(function(){
  'use strict';
  const ROOT='serverDataV2', MAX_DOC_BYTES=700*1024, CHUNK_SIZE=620*1024;
  const KEYS=['suri.booking.data.v2','suri.booking.preview.v1','suri.booking.settings.v1','suriCustomerSortV2','assifit.hh1.closedWeekdays'];
  const SYNC_LOCAL_PREFIX='assifit.serverDataV2.';
  const SYNC_LOCAL_KEYS=['assifit.messaging.synced.v1'];
  const COLLECTIONS=['customers','bookings','treatmentRecords','consents','palettes','appState'];
  const SOURCE_OF={customers:'customers',bookings:'bookings',treatmentRecords:'records',consents:'consents',palettes:'palettes',appState:'appState'};
  /* 저장 순서: 설정(별도) → 예약/기록/동의서/팔레트/앱상태 → 고객(대용량, 마지막) */
  const SAVE_ORDER=['bookings','treatmentRecords','consents','palettes','appState','customers'];
  const SERVER_META=['_schemaVersion','_migrationId','_savedAt','_chunked','_chunkCount','_bytes'];
  const HASH_IGNORED=['id',...SERVER_META];
  const NESTED='__ASSIFIT_NESTED_ARRAY_JSON__:';
  const nativeSet=Storage.prototype.setItem;
  const safeJson=v=>{try{return JSON.parse(v);}catch(_){return v;}};
  const clone=v=>safeJson(JSON.stringify(v));
  const cleanId=(v,f)=>String(v||f||crypto.randomUUID()).replace(/[^a-zA-Z0-9_-]/g,'_').slice(0,120);
  const now=()=>new Date().toISOString();
  const encodeNested=v=>{
    if(Array.isArray(v)) return v.map(x=>Array.isArray(x)?NESTED+JSON.stringify(x):encodeNested(x));
    if(v&&typeof v==='object') return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,encodeNested(x)]));
    return v;
  };
  const decodeNested=v=>{
    if(typeof v==='string'&&v.startsWith(NESTED)){const p=safeJson(v.slice(NESTED.length));return p===v.slice(NESTED.length)?v:decodeNested(p);}
    if(Array.isArray(v)) return v.map(decodeNested);
    if(v&&typeof v==='object') return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,decodeNested(x)]));
    return v;
  };
  /* Firestore 문서에만 붙는 서버 내부 메타 필드를 제거한다(로컬 데이터에는 남기지 않음). */
  const stripServerMeta=v=>{
    if(!v||typeof v!=='object'||Array.isArray(v))return v;
    const out={};
    for(const k of Object.keys(v))if(!SERVER_META.includes(k))out[k]=v[k];
    return out;
  };
  /* 빈 문자열·null·빈 배열·빈 객체는 로컬 JSON 용량만 늘리므로 저장 전에 정리한다. */
  const isEmptyValue=v=>v===null||v===undefined||v===''||(Array.isArray(v)?v.length===0:(typeof v==='object'&&Object.keys(v).length===0));
  const compactValue=v=>{
    if(Array.isArray(v))return v.map(compactValue);
    if(v&&typeof v==='object'){
      const out={};
      for(const k of Object.keys(v)){const x=compactValue(v[k]);if(!isEmptyValue(x))out[k]=x;}
      return out;
    }
    return v;
  };
  const compactCustomer=c=>{
    const stripped=stripServerMeta(c);
    return stripped&&typeof stripped==='object'&&!Array.isArray(stripped)?compactValue(stripped):stripped;
  };
  const stripUndefined=v=>{
    if(Array.isArray(v)) return v.map(stripUndefined);
    if(v&&typeof v==='object') return Object.fromEntries(Object.entries(v).filter(([,x])=>x!==undefined).map(([k,x])=>[k,stripUndefined(x)]));
    return v;
  };
  const jsonSize=v=>new Blob([JSON.stringify(v)]).size;
  const isSyncLocalKey=k=>String(k||'').startsWith(SYNC_LOCAL_PREFIX)||SYNC_LOCAL_KEYS.includes(k);

  /* ── 변경 감지용 해시 ──────────────────────────────────────────── */
  const stableStringify=v=>{
    if(v===null||typeof v!=='object')return JSON.stringify(v===undefined?null:v);
    if(Array.isArray(v))return '['+v.map(stableStringify).join(',')+']';
    return '{'+Object.keys(v).filter(k=>v[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+stableStringify(v[k])).join(',')+'}';
  };
  const hashText=str=>{
    let h1=0xdeadbeef^0x9e3779b9,h2=0x41c6ce57;
    for(let i=0;i<str.length;i++){const ch=str.charCodeAt(i);h1=Math.imul(h1^ch,2654435761);h2=Math.imul(h2^ch,1597334677);}
    h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);
    h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);
    return (4294967296*(2097151&h2)+(h1>>>0)).toString(16).padStart(14,'0').slice(-12);
  };
  const hashValue=v=>hashText(typeof v==='string'?v:stableStringify(v));
  const entityCore=item=>{
    if(!item||typeof item!=='object')return item;
    const out={};
    for(const k of Object.keys(item))if(!HASH_IGNORED.includes(k))out[k]=item[k];
    return out;
  };
  /* customers는 빈 필드를 정리한 형태를 기준으로 해시한다(서버·로컬 어느 쪽에 빈 필드가 있든 같은 해시). */
  const hashEntity=(item,col)=>{
    const base=col==='customers'&&item&&typeof item==='object'&&!Array.isArray(item)?compactCustomer(item):item;
    return hashValue(entityCore(base));
  };

  /* ── 로컬 데이터 수집 ──────────────────────────────────────────── */
  async function collect(){
    const get=(k,d)=>{let raw=null;try{raw=localStorage.getItem(k);}catch(_){}const v=raw==null?d:safeJson(raw);return v==null?d:v;};
    const booking=(()=>{const v=get('suri.booking.data.v2',{});return v&&typeof v==='object'&&!Array.isArray(v)?v:{};})();
    const settings=(booking.settings&&typeof booking.settings==='object'&&Object.keys(booking.settings).length)?booking.settings:(()=>{const v=get('suri.booking.settings.v1',{});return v&&typeof v==='object'&&!Array.isArray(v)?v:{};})();
    let templates=[];
    try{if(window.CustomDocuments?.all)templates=await window.CustomDocuments.all();}catch(_){}
    const customers=Array.isArray(booking.customers)?booking.customers:[];
    const bookings=Array.isArray(booking.reservations)?booking.reservations:[];
    const records=Array.isArray(booking.treatmentRecords)?booking.treatmentRecords:[];
    const consents=templates.map((x,i)=>({id:cleanId(x.id,'template_'+i),type:'documentTemplate',...x}));
    const palettes=[],appState=[];
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(!key||KEYS.includes(key)||isSyncLocalKey(key))continue;
      let raw=null;try{raw=localStorage.getItem(key);}catch(_){continue;}
      const value=safeJson(raw);
      if(/(brow|lip|palette)/i.test(key))palettes.push({id:cleanId(key),sourceKey:key,value});
      else appState.push({id:cleanId(key),key,value});
    }
    return {customers,bookings,records,consents,palettes,appState,settings,counts:{customers:customers.length,bookings:bookings.length,records:records.length,consents:consents.length,palettes:palettes.length,appState:appState.length}};
  }
  /* 로그인 fast-path 진입 전에 로컬 고객·예약 개수만 가볍게 확인한다(전체 collect는 하지 않음). */
  function localDataCounts(){
    let booking=null;
    try{const raw=localStorage.getItem('suri.booking.data.v2');booking=raw?safeJson(raw):null;}catch(_){}
    const customers=booking&&Array.isArray(booking.customers)?booking.customers.length:0;
    const bookings=booking&&Array.isArray(booking.reservations)?booking.reservations.length:0;
    return {customers,bookings};
  }

  let root=null, loading=true, syncTimer=0, ready=false, currentUid=null, syncPromise=null, syncAgain=false;

  /* ── 엔티티 해시 인덱스(기기 로컬) ────────────────────────────────
   * 마지막으로 서버와 같았던 각 엔티티의 해시를 보관해, 저장할 때 바뀐 항목만 올린다.
   * "id:hash" 줄바꿈 목록으로 압축하고, localStorage 5MB 한도를 아끼기 위해 IndexedDB에
   * 우선 저장한다(IndexedDB를 쓸 수 없을 때만 localStorage 폴백).
   */
  const indexKey=uid=>SYNC_LOCAL_PREFIX+'index.'+uid;
  const markerKey=uid=>SYNC_LOCAL_PREFIX+'applied.'+uid;
  const reloadKeyFor=uid=>SYNC_LOCAL_PREFIX+'reload.'+uid;
  const ownerKey=SYNC_LOCAL_PREFIX+'owner';
  const emptyIndex=()=>({v:1,settingsHash:'',entities:Object.fromEntries(COLLECTIONS.map(c=>[c,{}]))});
  const IDB_NAME='assifit-sync-v2',IDB_STORE='index';
  let idbPromise=null;
  function openIndexDb(){
    if(idbPromise)return idbPromise;
    idbPromise=new Promise(resolve=>{
      try{
        if(typeof indexedDB==='undefined'||!indexedDB){resolve(null);return;}
        const req=indexedDB.open(IDB_NAME,1);
        req.onupgradeneeded=()=>{try{if(!req.result.objectStoreNames.contains(IDB_STORE))req.result.createObjectStore(IDB_STORE);}catch(_){}};
        req.onsuccess=()=>resolve(req.result||null);
        req.onerror=()=>{console.warn('어시핏 IndexedDB를 열지 못해 localStorage를 사용합니다',req.error);resolve(null);};
        req.onblocked=()=>resolve(null);
      }catch(e){console.warn('어시핏 IndexedDB를 사용할 수 없습니다',e);resolve(null);}
    });
    return idbPromise;
  }
  function idbGet(key){
    return openIndexDb().then(db=>new Promise(resolve=>{
      if(!db)return resolve(null);
      try{
        const tx=db.transaction(IDB_STORE,'readonly'),req=tx.objectStore(IDB_STORE).get(key);
        req.onsuccess=()=>resolve(req.result===undefined?null:req.result);
        req.onerror=()=>resolve(null);
      }catch(_){resolve(null);}
    }));
  }
  function idbSet(key,value){
    return openIndexDb().then(db=>new Promise(resolve=>{
      if(!db)return resolve(false);
      try{
        const tx=db.transaction(IDB_STORE,'readwrite');
        tx.objectStore(IDB_STORE).put(value,key);
        tx.oncomplete=()=>resolve(true);
        tx.onerror=()=>resolve(false);
        tx.onabort=()=>resolve(false);
      }catch(_){resolve(false);}
    }));
  }
  function idbDelete(key){
    return openIndexDb().then(db=>new Promise(resolve=>{
      if(!db)return resolve(false);
      try{
        const tx=db.transaction(IDB_STORE,'readwrite');
        tx.objectStore(IDB_STORE).delete(key);
        tx.oncomplete=()=>resolve(true);
        tx.onerror=()=>resolve(false);
        tx.onabort=()=>resolve(false);
      }catch(_){resolve(false);}
    }));
  }
  function serializeIndex(idx){
    const o={v:1,settingsHash:idx.settingsHash||'',entities:{}};
    for(const c of COLLECTIONS)o.entities[c]=Object.entries(idx.entities[c]||{}).map(([id,h])=>id+':'+h).join('\n');
    return o;
  }
  function parseIndex(o){
    if(!o||o.v!==1)return null;
    const idx={v:1,settingsHash:o.settingsHash||'',entities:{}};
    for(const c of COLLECTIONS){
      const map={},raw=o.entities&&o.entities[c]||'';
      for(const line of String(raw).split('\n')){
        if(!line)continue;
        const p=line.lastIndexOf(':');
        if(p<1)continue;
        map[line.slice(0,p)]=line.slice(p+1);
      }
      idx.entities[c]=map;
    }
    return idx;
  }
  /* 예전 localStorage 인덱스가 있으면 IndexedDB로 옮기고 localStorage에서 지워 용량을 확보한다. */
  async function readIndex(uid){
    try{
      const legacy=localStorage.getItem(indexKey(uid));
      if(legacy){
        const parsed=parseIndex(safeJson(legacy));
        if(parsed){
          if(await idbSet(uid,serializeIndex(parsed))){try{localStorage.removeItem(indexKey(uid));}catch(_){}}
          return parsed;
        }
        try{localStorage.removeItem(indexKey(uid));}catch(_){}
      }
    }catch(_){}
    try{
      const stored=await idbGet(uid);
      const parsed=stored?parseIndex(stored):null;
      if(parsed)return parsed;
    }catch(_){}
    try{
      const raw=localStorage.getItem(indexKey(uid));
      if(raw)return parseIndex(safeJson(raw));
    }catch(_){}
    return null;
  }
  async function writeIndex(uid,idx){
    const o=serializeIndex(idx);
    if(await idbSet(uid,o)){
      try{if(localStorage.getItem(indexKey(uid))!==null)localStorage.removeItem(indexKey(uid));}catch(_){}
      return;
    }
    try{nativeSet.call(localStorage,indexKey(uid),JSON.stringify(o));}
    catch(e){console.warn('어시핏 동기화 인덱스를 저장하지 못했습니다(용량 부족 가능)',e);}
  }
  /* 적용 표시(marker)와 인덱스를 지워 다음 로그인에서 fast-path 없이 전체 복구를 다시 시도하게 한다. */
  async function clearApplied(uid){
    try{localStorage.removeItem(markerKey(uid));}catch(_){}
    try{await idbDelete(uid);}catch(_){}
    try{localStorage.removeItem(indexKey(uid));}catch(_){}
  }
  /* localStorage 사용 현황(진단용). */
  function storageUsage(){
    let total=0;const items=[];
    try{
      for(let i=0;i<localStorage.length;i++){
        const k=localStorage.key(i);if(k==null)continue;
        const len=k.length+(localStorage.getItem(k)||'').length;
        total+=len;items.push({key:k,chars:len});
      }
    }catch(_){}
    items.sort((a,b)=>b.chars-a.chars);
    return {chars:total,top:items.slice(0,8)};
  }
  /* 복구 전에 용량을 차지하는 보조 캐시(구 인덱스 키, 필요 시 레거시 미리보기)를 정리한다. */
  async function purgeAuxiliaryStorage(aggressive){
    const removed=[];
    try{
      for(let i=0;i<localStorage.length;i++){
        const k=localStorage.key(i)||'';
        if(!k.startsWith(SYNC_LOCAL_PREFIX+'index.'))continue;
        const uid=k.slice((SYNC_LOCAL_PREFIX+'index.').length);
        let moved=false;
        try{const parsed=parseIndex(safeJson(localStorage.getItem(k)));if(parsed&&await idbSet(uid,serializeIndex(parsed)))moved=true;}catch(_){}
        if(moved||aggressive){try{localStorage.removeItem(k);removed.push(k);}catch(_){}}
      }
    }catch(_){}
    if(aggressive){try{if(localStorage.getItem('suri.booking.preview.v1')!==null){localStorage.removeItem('suri.booking.preview.v1');removed.push('suri.booking.preview.v1');}}catch(_){}}
    if(removed.length)console.warn('어시핏 로컬 저장 공간 확보를 위해 보조 캐시를 정리했습니다',removed);
    return removed;
  }
  function entityIdFor(col,item){
    if(!item||typeof item!=='object')return '';
    if(col==='appState')return cleanId(item.id||item.key,'');
    if(col==='palettes')return cleanId(item.id||item.sourceKey,'');
    return cleanId(item.id,'');
  }
  function indexFromSnapshot(s){
    const idx=emptyIndex();
    for(const col of COLLECTIONS){
      for(const item of (s[SOURCE_OF[col]]||[])){
        const id=entityIdFor(col,item);
        if(!id)continue;
        idx.entities[col][id]=hashEntity(item,col);
      }
    }
    idx.settingsHash=hashValue(s.settings||{});
    return idx;
  }
  function localDiffersFromSnapshotIndex(local,idx){
    const hasSomething=local.customers.length||local.bookings.length||local.records.length||local.consents.length||local.palettes.length||Object.keys(local.settings||{}).length;
    if(!hasSomething)return false;
    for(const col of COLLECTIONS){
      if(col==='appState')continue;
      for(const item of (local[SOURCE_OF[col]]||[])){
        const h=hashEntity(item,col),id=entityIdFor(col,item)||cleanId('auto_'+h);
        if(idx.entities[col][id]!==h)return true;
      }
    }
    if(Object.keys(local.settings||{}).length&&hashValue(local.settings||{})!==idx.settingsHash)return true;
    return false;
  }
  /* 이 브라우저의 예약 데이터가 어느 계정 것인지(다른 계정 로그인 시 데이터 복사 방지) */
  function localDataOwner(uid){
    try{const o=localStorage.getItem(ownerKey);if(o)return o;}catch(_){}
    const known=new Set();
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i)||'';
      if(k.startsWith(SYNC_LOCAL_PREFIX+'applied.'))known.add(k.slice((SYNC_LOCAL_PREFIX+'applied.').length));
      else if(k.startsWith(SYNC_LOCAL_PREFIX+'index.'))known.add(k.slice((SYNC_LOCAL_PREFIX+'index.').length));
    }
    if(known.size===1)return [...known][0];
    if(known.has(uid))return uid;
    return null;
  }
  const markOwner=uid=>{try{nativeSet.call(localStorage,ownerKey,uid);}catch(_){}};

  /* ── Firestore 쓰기 ────────────────────────────────────────────── */
  async function writeChunkedEntity(collection,id,data,migrationId){
    const ref=root.collection(collection).doc(cleanId(id));
    const payload=stripUndefined(encodeNested({...clone(data),_schemaVersion:2,_migrationId:migrationId,_savedAt:now()}));
    const text=JSON.stringify(payload), total=Math.ceil(text.length/CHUNK_SIZE);
    await ref.set({_schemaVersion:2,_migrationId:migrationId,_savedAt:now(),_chunked:true,_chunkCount:total,_bytes:text.length},{merge:true});
    for(let i=0;i<total;i++)await ref.collection('chunks').doc(String(i+1).padStart(5,'0')).set({index:i+1,data:text.slice(i*CHUNK_SIZE,(i+1)*CHUNK_SIZE),_migrationId:migrationId});
  }
  function buildUploadList(col,list,idx){
    const out=[];
    const core=(col==='customers'||col==='bookings'||col==='treatmentRecords');
    for(const item of list){
      if(!item||typeof item!=='object')continue;
      const h=hashEntity(item,col);
      const id=entityIdFor(col,item)||cleanId('auto_'+h);
      if(idx.entities[col][id]===h)continue;
      const data=(core&&!item.id)?{...item,id}:item;
      out.push({id,data,hash:h});
    }
    return out;
  }
  async function runSave(){
    const uid=currentUid;
    if(!uid||!root)return false;
    const d=await collect();
    const hasDeviceData=Boolean(d.customers.length||d.bookings.length||d.records.length||d.consents.length||d.palettes.length||d.appState.length||Object.keys(d.settings||{}).length);
    if(!hasDeviceData)return false;
    let idx=await readIndex(uid);
    if(!idx){
      /* 기준 인덱스가 없으면 서버 현재 상태를 한 번 읽어 기준으로 삼는다(전체 재업로드 방지). */
      try{
        const metaSnap=await root.collection('meta').doc('current').get();
        if(metaSnap.exists){idx=indexFromSnapshot(await snapshot(metaSnap.data()));}
        else idx=emptyIndex();
        await writeIndex(uid,idx);
      }catch(e){console.warn('어시핏 서버 기준 목록을 읽지 못했습니다',e);idx=emptyIndex();}
    }
    const migrationId='sync_'+Date.now(),ts=now();
    const pending=[],errors=[]; /* 이번 저장에서 올릴 문서(설정 → 예약/기록/동의서/팔레트/앱상태 → 고객 순) */
    let changed=false,dirty=false;
    try{
      /* 1) 설정(자동문자발송 포함) — 작고 가장 자주 바뀌므로 맨 앞에 둔다 */
      const settingsHash=hashValue(d.settings||{});
      if(idx.settingsHash!==settingsHash){
        const payload={_schemaVersion:2,value:encodeNested(d.settings||{}),_savedAt:ts};
        pending.push({col:'appState',id:'settings',payload,bytes:jsonSize(payload),apply:()=>{idx.settingsHash=settingsHash;}});
      }
      /* 2) 바뀐 엔티티만 모은다. 700KB 초과 문서는 기존 청크 방식으로 먼저 저장한다. */
      for(const col of SAVE_ORDER){
        const list=buildUploadList(col,d[SOURCE_OF[col]]||[],idx);
        for(const x of list){
          const payload=stripUndefined(encodeNested({...clone(x.data),_schemaVersion:2,_migrationId:migrationId,_savedAt:ts,_chunked:false}));
          const bytes=jsonSize(payload);
          if(bytes<=MAX_DOC_BYTES)pending.push({col,id:x.id,payload,bytes,apply:()=>{idx.entities[col][x.id]=x.hash;}});
          else{await writeChunkedEntity(col,x.id,x.data,migrationId);idx.entities[col][x.id]=x.hash;changed=true;}
        }
      }
      if(pending.length||changed){
        dirty=true;
        if(pending.length){
          /* 이번 저장으로 바뀔 최종 개수를 미리 계산해 meta/current를 같은 배치에 넣는다(왕복 1회로 저장 완료). */
          const predicted={};
          for(const c of COLLECTIONS)predicted[c]=Object.keys(idx.entities[c]||{}).length;
          const seenNew=new Set();
          for(const p of pending){
            if(p.col==='appState'&&p.id==='settings')continue;
            const key=p.col+'\u0000'+p.id;
            if(seenNew.has(key))continue;
            seenNew.add(key);
            if(!idx.entities[p.col]||!(p.id in idx.entities[p.col]))predicted[p.col]=(predicted[p.col]||0)+1;
          }
          const updatedAt=now();
          const queue=[...pending,{col:'meta',id:'current',payload:{schemaVersion:2,counts:predicted,updatedAt,source:'automatic-sync'},bytes:160,isMeta:true,apply:()=>{}}];
          let i=0,metaCommitted=false;
          while(i<queue.length){
            const batch=db.batch(),group=[];
            let bytes=0;
            while(i<queue.length&&group.length<400&&bytes<1500000){
              const it=queue[i++];
              batch.set(root.collection(it.col).doc(it.id),it.payload,{merge:true});
              bytes+=it.bytes;
              group.push(it);
            }
            try{
              await batch.commit();
              for(const it of group){it.apply();if(it.isMeta)metaCommitted=true;}
            }catch(err){
              console.warn('어시핏 배치 저장 실패, 개별 저장으로 재시도',err);
              let cursor=0;
              const worker=async()=>{
                while(cursor<group.length){
                  const it=group[cursor++];
                  if(it.isMeta)continue;
                  try{await root.collection(it.col).doc(it.id).set(it.payload,{merge:true});it.apply();}
                  catch(e){errors.push(e);}
                }
              };
              await Promise.all(Array.from({length:Math.min(6,group.length)},worker));
            }
          }
          if(metaCommitted){
            nativeSet.call(localStorage,markerKey(uid),syncToken({updatedAt,counts:predicted}));
          }else{
            /* meta를 배치에서 못 썼으면 실제로 반영된 개수로 한 번 더 기록한다. */
            const counts2={};
            for(const c of COLLECTIONS)counts2[c]=Object.keys(idx.entities[c]||{}).length;
            const updatedAt2=now();
            try{
              await root.collection('meta').doc('current').set({schemaVersion:2,counts:counts2,updatedAt:updatedAt2,source:'automatic-sync'},{merge:true});
              nativeSet.call(localStorage,markerKey(uid),syncToken({updatedAt:updatedAt2,counts:counts2}));
            }catch(e){errors.push(e);}
          }
        }else{
          /* 청크(대용량) 엔티티만 바뀐 경우 */
          const counts={};
          for(const c of COLLECTIONS)counts[c]=Object.keys(idx.entities[c]||{}).length;
          const updatedAt=now();
          await root.collection('meta').doc('current').set({schemaVersion:2,counts,updatedAt,source:'automatic-sync'},{merge:true});
          nativeSet.call(localStorage,markerKey(uid),syncToken({updatedAt,counts}));
        }
        markOwner(uid);
        await writeIndex(uid,idx);
        if(errors.length)throw errors[0];
      }
      return true;
    }catch(e){
      try{if(dirty)await writeIndex(uid,idx);}catch(_){}
      console.warn('어시핏 서버 자동 저장 실패',e);
      return false;
    }
  }
  async function saveAll(){
    if(!ready||loading)return false;
    if(syncPromise){syncAgain=true;return syncPromise;}
    syncPromise=(async()=>{
      let ok=false;
      try{
        do{syncAgain=false;ok=await runSave();}while(syncAgain&&ok);
      }catch(e){console.warn('어시핏 서버 자동 저장 실패',e);ok=false;}
      return ok;
    })();
    try{return await syncPromise;}
    finally{
      syncPromise=null;
      if(syncAgain&&ready){syncAgain=false;scheduleSave();}
    }
  }
  const scheduleSave=()=>{if(loading||!ready)return;clearTimeout(syncTimer);syncTimer=setTimeout(()=>{saveAll();},700);};
  async function readEntity(collection,id){
    const ref=root.collection(collection).doc(id), snap=await ref.get();if(!snap.exists)return null;
    const v=snap.data();if(!v._chunked)return stripServerMeta(decodeNested(v));
    const c=await ref.collection('chunks').orderBy('index').get();return stripServerMeta(decodeNested(safeJson(c.docs.map(x=>x.data().data||'').join(''))));
  }
  async function readAll(collection){
    const s=await root.collection(collection).get(), out=[];
    for(const d of s.docs){
      if(collection==='appState'&&d.id==='settings')continue;
      const raw=d.data();
      let v;
      if(!raw._chunked) v=decodeNested(raw);
      else {
        const c=await d.ref.collection('chunks').orderBy('index').get();
        v=decodeNested(safeJson(c.docs.map(x=>x.data().data||'').join('')));
      }
      v=stripServerMeta(v);
      if(v)out.push(v);
    }
    return out;
  }
  async function snapshot(metaData){
    let meta=metaData;
    if(!meta){
      const metaSnap=await root.collection('meta').doc('current').get();
      if(!metaSnap.exists)return null;
      meta=metaSnap.data();
    }
    const settings=await root.collection('appState').doc('settings').get();
    const [customers,bookings,records,consents,palettes,appState]=await Promise.all([
      readAll('customers'),readAll('bookings'),readAll('treatmentRecords'),
      readAll('consents'),readAll('palettes'),readAll('appState')
    ]);
    return {meta,customers,bookings,records,consents,palettes,appState,settings:settings.exists?stripServerMeta(decodeNested(settings.data().value)):{}};
  }
  const stampValue=v=>v&&typeof v.toMillis==='function'?String(v.toMillis()):String(v||'');
  const syncToken=m=>{
    const c=m?.counts||{};
    return [stampValue(m?.updatedAt),c.customers||0,c.bookings||0,c.records||0,c.consents||0,c.palettes||0,c.appState||0].join(':');
  };
  async function restore(s){
    loading=true;
    /* 복구할 때 빈 필드 정리·서버 메타 제거로 localStorage 용량을 최소화한다. */
    const customers=(s.customers||[]).map(compactCustomer);
    const text=JSON.stringify({version:2,customers,reservations:s.bookings||[],treatmentRecords:s.records||[],settings:s.settings||{}});
    await purgeAuxiliaryStorage(false);
    const writeData=()=>nativeSet.call(localStorage,'suri.booking.data.v2',text);
    try{
      writeData();
    }catch(e){
      console.warn('어시핏 복구 데이터 저장 실패 — 보조 캐시를 정리하고 다시 시도합니다',{chars:text.length,customers:customers.length,name:e&&e.name,message:e&&e.message,usage:storageUsage()},e);
      await purgeAuxiliaryStorage(true);
      try{
        writeData();
      }catch(e2){
        console.warn('어시핏 서버 데이터를 로컬 저장소에 저장하지 못했습니다',{chars:text.length,customers:customers.length,name:e2&&e2.name,message:e2&&e2.message,usage:storageUsage()},e2);
        throw e2;
      }
    }
    if(text.length>2400000)console.warn('어시핏 복구 데이터가 localStorage 한도에 가깝습니다',{chars:text.length,customers:customers.length,usage:storageUsage()});
    try{nativeSet.call(localStorage,'suri.booking.settings.v1',JSON.stringify(s.settings||{}));}
    catch(e){console.warn('어시핏 설정을 로컬에 저장하지 못했습니다',e);}
    for(const x of s.appState||[])if(x.key&&!isSyncLocalKey(x.key)){try{nativeSet.call(localStorage,x.key,JSON.stringify(x.value));}catch(e){console.warn('어시핏 앱 상태를 로컬에 저장하지 못했습니다: '+x.key,e);}}
    for(const x of s.palettes||[])if(x.sourceKey){try{nativeSet.call(localStorage,x.sourceKey,JSON.stringify(x.value));}catch(e){console.warn('어시핏 팔레트를 로컬에 저장하지 못했습니다: '+x.sourceKey,e);}}
    if(window.CustomDocuments?.put)for(const x of s.consents||[])await window.CustomDocuments.put(x);
  }
  function reloadOnce(uid,token){
    const reloadKey=reloadKeyFor(uid);
    if(sessionStorage.getItem(reloadKey)===token)return false;
    sessionStorage.setItem(reloadKey,token);
    const u=new URL(location.href);
    u.searchParams.set('sync',String(Date.now()));
    location.replace(u.toString());
    return true;
  }
  async function onLogin(user){
    currentUid=user.uid;
    root=window.assifitCloud.db.collection('shops').doc(user.uid).collection(ROOT).doc('v2');
    const reloadKey=reloadKeyFor(user.uid);
    loading=true;ready=false;
    try{
      const forceRestore=new URLSearchParams(location.search).get('sync')==='force';
      const owner=localDataOwner(user.uid);
      const belongsToOther=Boolean(owner&&owner!==user.uid);
      const metaSnap=await root.collection('meta').doc('current').get();
      if(belongsToOther){
        /* 이 브라우저에 남은 예약 데이터가 다른 계정(예: 운영자 계정) 것으로 표시돼 있으면
           그 데이터를 이 계정으로 복사하거나 덮어쓰지 않고 동기화를 보류한다. */
        console.warn('이 기기의 예약 데이터는 다른 계정 소유로 표시되어 있어 이 계정에서는 자동 동기화를 보류합니다.');
        loading=false;ready=false;
        return;
      }
      if(!metaSnap.exists){
        /* 서버에 아직 데이터가 없는 계정: 이 기기의 데이터를 그대로 올린다. */
        loading=false;ready=true;
        await saveAll();
        setTimeout(()=>window.assifitCloud?.rescheduleAll?.(),300);
        return;
      }
      const meta=metaSnap.data();
      const metaToken=syncToken(meta);
      const marker=localStorage.getItem(markerKey(user.uid));
      const existingIndex=await readIndex(user.uid);
      let fastPath=!forceRestore&&marker===metaToken&&existingIndex;
      if(fastPath){
        /* marker·index가 일치해도 로컬 고객/예약 수가 서버 meta.counts보다 적으면(과거 iOS 5MB 한도 복구 실패 등)
           fast-path로 건너뛰지 않고 서버 스냅샷과 비교해 전체 복구 경로로 진행한다. */
        try{
          const localCounts=localDataCounts();
          const serverCustomers=Number(meta&&meta.counts&&meta.counts.customers||0);
          const serverBookings=Number(meta&&meta.counts&&meta.counts.bookings||0);
          if(localCounts.customers<serverCustomers||localCounts.bookings<serverBookings){
            fastPath=false;
            console.warn('어시핏 로컬 데이터가 서버보다 적어 전체 복구를 진행합니다',{local:localCounts,server:{customers:serverCustomers,bookings:serverBookings}});
          }
        }catch(e){fastPath=false;console.warn('어시핏 로컬 데이터 개수를 확인하지 못해 전체 복구를 진행합니다',e);}
      }
      if(fastPath){
        /* 이미 이 서버 상태를 이 기기에 적용한 뒤다. 전체 스냅샷을 다시 읽지 않고 남은 로컬 변경만 올린다. */
        sessionStorage.removeItem(reloadKey);
        loading=false;ready=true;
        await saveAll();
        setTimeout(()=>window.assifitCloud?.rescheduleAll?.(),300);
        return;
      }
      /* meta.counts가 엑셀 가져오기 직후처럼 오래됐을 수 있어 실제 컬렉션 크기로 다시 센다. */
      const s=await snapshot(meta);
      const actualCounts={};
      for(const c of COLLECTIONS)actualCounts[c]=(s[SOURCE_OF[c]]||[]).length;
      const serverToken=syncToken({...meta,counts:actualCounts});
      const serverIndex=indexFromSnapshot(s);
      if(JSON.stringify(meta.counts||{})!==JSON.stringify(actualCounts)){
        try{await root.collection('meta').doc('current').set({counts:actualCounts,verifiedAt:now()},{merge:true});}catch(_){}
      }
      const local=await collect();
      const localChanged=localDiffersFromSnapshotIndex(local,serverIndex);
      if(forceRestore||!localChanged){
        /* 이 기기에 보존할 새 데이터가 없다(새 기기·초기 상태) → 서버 스냅샷 복구 */
        await restore(s);
        await writeIndex(user.uid,serverIndex);
        nativeSet.call(localStorage,markerKey(user.uid),serverToken);
        markOwner(user.uid);
        loading=false;ready=false;
        if(reloadOnce(user.uid,serverToken))return;
        /* 이미 같은 토큰으로 한 번 새로고침했다면 무한 새로고침 대신 바로 동기화를 연다(ready=false 고착 수정). */
        console.warn('어시핏 서버 데이터는 복구했지만 화면 새로고침을 반복하지 않습니다.');
        loading=false;ready=true;
        setTimeout(()=>window.assifitCloud?.rescheduleAll?.(),300);
        return;
      }
      /* 이 기기에 서버보다 새 데이터(예약·설정·고객 등)가 있다 → 서버 스냅샷으로 덮어쓰지 않고 먼저 올린다(merge). */
      await writeIndex(user.uid,serverIndex);
      loading=false;ready=true;
      const pushed=await saveAll();
      const serverHasExtra=COLLECTIONS.some(c=>{
        const localIds=new Set((local[SOURCE_OF[c]]||[]).map(item=>entityIdFor(c,item)||cleanId('auto_'+hashEntity(item,c))));
        return Object.keys(serverIndex.entities[c]||{}).some(id=>!localIds.has(id));
      });
      if(pushed&&(marker!==serverToken||serverHasExtra)){
        /* 다른 기기의 변경분까지 합쳐 보이도록 병합된 스냅샷을 다시 받아 복구한다(1회 새로고침). */
        const metaSnap2=await root.collection('meta').doc('current').get();
        const meta2=metaSnap2.exists?metaSnap2.data():{};
        const s2=await snapshot(meta2);
        const counts2={};
        for(const c of COLLECTIONS)counts2[c]=(s2[SOURCE_OF[c]]||[]).length;
        const token2=syncToken({...meta2,counts:counts2});
        if(JSON.stringify(meta2.counts||{})!==JSON.stringify(counts2)){
          try{await root.collection('meta').doc('current').set({counts:counts2,verifiedAt:now()},{merge:true});}catch(_){}
        }
        try{
          await restore(s2);
        }catch(e){
          /* 복구 실패 시 marker·index를 남기지 않아 다음 로그인에서 fast-path로 건너뛰지 않게 한다. */
          await clearApplied(user.uid);
          throw e;
        }
        await writeIndex(user.uid,indexFromSnapshot(s2));
        nativeSet.call(localStorage,markerKey(user.uid),token2);
        markOwner(user.uid);
        loading=false;ready=false;
        if(reloadOnce(user.uid,token2))return;
        console.warn('어시핏 서버 데이터 병합 후 화면 새로고침을 반복하지 않습니다.');
        loading=false;ready=true;
      }
      setTimeout(()=>window.assifitCloud?.rescheduleAll?.(),300);
    }catch(e){loading=false;ready=false;console.warn('어시핏 서버 자동 복구 실패',{name:e&&e.name,message:e&&e.message,usage:storageUsage()},e);}
  }
  function installStorageHook(){
    if(Storage.prototype.setItem&&Storage.prototype.setItem.__assifitSyncV2Hook)return;
    const prev=Storage.prototype.setItem;
    const hooked=function(k,v){prev.call(this,k,v);if(this===localStorage&&KEYS.includes(k))scheduleSave();};
    hooked.__assifitSyncV2Hook=true;
    Storage.prototype.setItem=hooked;
  }
  const cloudButton=document.getElementById('asfCloud'),gate=document.getElementById('asfAuth'),form=document.getElementById('asfAuthForm'),msg=document.getElementById('asfAuthMsg');
  const cfg={apiKey:'AIzaSyD-qWYZltsXn7gfuElWByJZr_0by6oeadQ',authDomain:'makeupsuri-auth-test-16e83.firebaseapp.com',projectId:'makeupsuri-auth-test-16e83',storageBucket:'makeupsuri-auth-test-16e83.firebasestorage.app',messagingSenderId:'181043915599',appId:'1:181043915599:web:51804e8066d2d73a1ab33a'};
  const app=firebase.apps.length?firebase.app():firebase.initializeApp(cfg),auth=firebase.auth(),db=firebase.firestore();
  /* ── 자동문자발송 → 서버 예약 발송(팝빌) 동기화 ──────────────────────
   * 로컬 자동발송 잡(status==='scheduled' & 미래 시각)을 예약(bookingId) 단위로 묶어
   * scheduleAssifitReminder로 접수하고, 취소·제외된 잡은 cancelAssifitMessage로 취소한다.
   * 같은 잡을 반복 등록하지 않도록 예약별 fingerprint와 잡별 requestNum을
   * localStorage(assifit.messaging.synced.v1)에 보관한다.
   */
  const MSG_SYNC_KEY='assifit.messaging.synced.v1';
  const msgChannel=v=>String(v||'LMS').toUpperCase()==='ATA'?'ATA':'LMS';
  const phoneDigits=v=>String(v||'').replace(/\D/g,'');
  function readMsgSync(){
    try{const v=safeJson(localStorage.getItem(MSG_SYNC_KEY)||'null');if(v&&typeof v==='object'&&v.jobs&&typeof v.jobs==='object'&&v.bookings&&typeof v.bookings==='object')return {jobs:v.jobs,bookings:v.bookings};}catch(_){}
    return {jobs:{},bookings:{}};
  }
  function writeMsgSync(v){try{nativeSet.call(localStorage,MSG_SYNC_KEY,JSON.stringify(v));}catch(_){}}
  function messagingForScheduler(){
    let v2=null,v1=null;
    try{const b=safeJson(localStorage.getItem('suri.booking.data.v2')||'null');if(b&&b.settings)v2=b.settings.messaging||null;}catch(_){}
    try{const s=safeJson(localStorage.getItem('suri.booking.settings.v1')||'null');if(s)v1=s.messaging||null;}catch(_){}
    const has=m=>m&&Array.isArray(m.jobs)&&m.jobs.length>0;
    const score=m=>m?Math.max(0,...(Array.isArray(m.history)?m.history:[]).map(h=>Date.parse(h&&h.at)||0),...(Array.isArray(m.jobs)?m.jobs:[]).map(j=>Date.parse(j&&(j.createdAt||j.scheduledAt))||0)):0;
    let pick;
    if(has(v2)&&has(v1))pick=score(v1)>score(v2)?v1:v2;
    else if(has(v2))pick=v2;else if(has(v1))pick=v1;else pick=v2||v1||{};
    return {jobs:Array.isArray(pick.jobs)?pick.jobs:[]};
  }
  let reschedulePromise=null,rescheduleQueued=false;
  function rescheduleAll(){
    if(reschedulePromise){rescheduleQueued=true;return reschedulePromise;}
    reschedulePromise=(async()=>{
      const result={ok:true,scheduled:0,cancelled:0,skipped:0,errors:[],at:now()};
      try{await runReschedule(result);}catch(e){result.ok=false;result.errors.push(String(e&&e.message||e).slice(0,200));console.warn('자동발송 일정 동기화 실패',e);}
      return result;
    })().finally(()=>{reschedulePromise=null;if(rescheduleQueued){rescheduleQueued=false;setTimeout(rescheduleAll,150);}});
    return reschedulePromise;
  }
  async function runReschedule(result){
    const user=window.assifitCloud?.auth?.currentUser;
    if(!user)return;
    const call=name=>firebase.app().functions('asia-northeast3').httpsCallable(name);
    const scheduleFn=call('scheduleAssifitReminder'),cancelFn=call('cancelAssifitMessage');
    const jobs=messagingForScheduler().jobs,sync=readMsgSync(),nowMs=Date.now();
    const isFuture=j=>{const t=Date.parse(j&&j.scheduledAt);return Number.isFinite(t)&&t>nowMs;};
    const isActive=j=>j&&j.status==='scheduled'&&j.kind!=='manual'&&isFuture(j)&&phoneDigits(j.phone)&&String(j.text||'').trim();
    const active=new Map();
    for(const j of jobs){if(!isActive(j))continue;const bid=String(j.reservationId||'');if(!bid)continue;if(!active.has(bid))active.set(bid,[]);active.get(bid).push(j);}
    for(const list of active.values())list.sort((a,b)=>String(a.scheduledAt).localeCompare(String(b.scheduledAt))||String(a.id).localeCompare(String(b.id)));
    const jobById=new Map(jobs.map(j=>[String(j.id),j]));
    const touched=new Set([...active.keys(),...Object.keys(sync.bookings)]);
    for(const info of Object.values(sync.jobs))if(info&&info.bookingId)touched.add(String(info.bookingId));
    for(const bookingId of touched){
      const act=active.get(bookingId)||[];
      const fp=act.length?JSON.stringify(act.map(j=>[String(j.id),msgChannel(j.channel),String(j.scheduledAt),String(j.text||''),String(j.templateCode||''),j.fallbackSms!==false,phoneDigits(j.phone)])):'';
      const prev=sync.bookings[bookingId];
      if(prev&&!prev.pending&&prev.fingerprint===fp)continue;
      const activeIds=new Set(act.map(j=>String(j.id)));
      /* 1) 더 이상 활성 목록에 없는(취소·제외·변경) 잡은 서버 예약 취소 */
      for(const [jobId,info] of Object.entries(sync.jobs)){
        if(!info||String(info.bookingId)!==bookingId||activeIds.has(jobId))continue;
        const oldJob=jobById.get(jobId);
        const passed=oldJob&&Number.isFinite(Date.parse(oldJob.scheduledAt))&&Date.parse(oldJob.scheduledAt)<=nowMs;
        if(!passed){
          try{await cancelFn({requestNum:info.requestNum,channel:msgChannel(info.channel)});result.cancelled+=1;}
          catch(e){result.errors.push('cancel:'+String(e&&e.message||e).slice(0,120));console.warn('예약발송 취소 실패',jobId,e);}
        }
        delete sync.jobs[jobId];
      }
      /* 2) 서버가 받지 못하는 잡은 건너뛰고 보낼 수 있는 잡만 접수 */
      const sendable=[],skipped=[];
      for(const j of act){
        const channel=msgChannel(j.channel),receiver=phoneDigits(j.phone),message=String(j.text||'').trim();
        let reason='';
        if(!/^01[016789]\d{7,8}$/.test(receiver))reason='휴대폰번호 확인 필요';
        else if(!message)reason='문구 없음';
        else if(message.length>(channel==='ATA'?1300:1000))reason='문구 길이 초과';
        else if(channel==='ATA'&&!String(j.templateCode||'').trim())reason='알림톡 템플릿 코드 필요';
        if(reason)skipped.push({jobId:String(j.id),reason});else sendable.push({job:j,channel,receiver,message});
      }
      result.skipped+=skipped.length;
      if(!sendable.length){
        const hadServer=prev&&Array.isArray(prev.jobIds)&&prev.jobIds.length>0;
        if(hadServer){try{await scheduleFn({bookingId,autoSend:false});}catch(e){result.errors.push('disable:'+String(e&&e.message||e).slice(0,120));}}
        delete sync.bookings[bookingId];
        for(const [jobId,info] of Object.entries(sync.jobs))if(info&&String(info.bookingId)===bookingId)delete sync.jobs[jobId];
        writeMsgSync(sync);
        continue;
      }
      const rules=sendable.map(x=>({channel:x.channel,receiver:x.receiver,receiverName:String(x.job.name||'').slice(0,70),message:x.message,templateCode:x.channel==='ATA'?String(x.job.templateCode||'').trim():'',fallbackSms:x.job.fallbackSms!==false,reserveAt:x.job.scheduledAt}));
      try{
        const res=await scheduleFn({bookingId,autoSend:true,receiver:sendable[0].receiver,rules});
        const accepted=res&&res.data&&Array.isArray(res.data.accepted)?res.data.accepted:[];
        const keep=new Set();
        sendable.forEach((x,i)=>{
          const requestNum=accepted[i]&&accepted[i].requestNum;
          if(requestNum){sync.jobs[String(x.job.id)]={requestNum,channel:x.channel,bookingId,scheduledAt:x.job.scheduledAt,syncedAt:now()};keep.add(String(x.job.id));result.scheduled+=1;}
        });
        for(const [jobId,info] of Object.entries(sync.jobs))if(info&&String(info.bookingId)===bookingId&&!keep.has(jobId))delete sync.jobs[jobId];
        sync.bookings[bookingId]={fingerprint:fp,jobIds:[...keep],skipped,at:now()};
        writeMsgSync(sync);
      }catch(e){
        sync.bookings[bookingId]={fingerprint:fp,pending:true,jobIds:[],skipped,error:String(e&&e.message||e).slice(0,200),at:now()};
        writeMsgSync(sync);
        result.errors.push('schedule:'+String(e&&e.message||e).slice(0,160));
        console.warn('자동발송 예약 접수 실패',bookingId,e);
      }
    }
  }
  /* ── 알림톡 템플릿 ───────────────────────────────────────────────
   * 승인된 템플릿 목록(팝빌 중계서버 경유) · 승인 신청(어시핏 내부 접수) · 신청 목록.
   */
  async function callCloud(name,payload){
    const res=await firebase.app().functions('asia-northeast3').httpsCallable(name)(payload||{});
    return res&&res.data!==undefined?res.data:{};
  }
  async function listAlimtalkTemplates(){return callCloud('listAssifitAlimtalkTemplates',{});}
  async function listAlimtalkRequests(){return callCloud('listAssifitAlimtalkRequests',{});}
  async function requestAlimtalkTemplate(payload){return callCloud('requestAssifitAlimtalkTemplate',payload||{});}
  /* 팝빌 실제 발송 결과(발송 완료·실패·대기·취소·미확인) 조회 — messageLogs/scheduledMessages 에 delivery* 필드 반영 후 내역 반환 */
  async function getMessageStatuses(payload){return callCloud('getAssifitMessageStatuses',payload||{});}
  window.assifitCloud={auth,db,push:saveAll,syncState:()=>({ready,loading,uid:currentUid,busy:Boolean(syncPromise)}),signOut:()=>auth.signOut(),schedule:async p=>firebase.app().functions('asia-northeast3').httpsCallable('scheduleAssifitReminder')(p),cancelMessage:async p=>firebase.app().functions('asia-northeast3').httpsCallable('cancelAssifitMessage')(p),listAlimtalkTemplates,listAlimtalkRequests,requestAlimtalkTemplate,getMessageStatuses,rescheduleAll};
  /* 일반(베이직·스탠다드) 홈은 basic-account-auth가 #asfAuth 로그인 UI를 다시 그리므로
     그때는 로그인 폼 이벤트를 서버 동기화가 직접 잡지 않는다(로그인 상태만 받아서 동기화). */
  const externalAuthUi=Boolean(window.ASSIFIT_CONFIG&&window.ASSIFIT_CONFIG.mode==='general-web');
  if(!externalAuthUi&&cloudButton)cloudButton.onclick=()=>auth.currentUser?auth.signOut():(gate.hidden=false);
  auth.onAuthStateChanged(async user=>{
    if(!user){currentUid=null;clearTimeout(syncTimer);loading=false;ready=false;if(!externalAuthUi&&gate)gate.hidden=false;if(cloudButton)cloudButton.textContent='로그인';return;}
    if(!externalAuthUi){if(gate)gate.hidden=true;if(cloudButton)cloudButton.textContent='로그아웃';}
    installStorageHook();await onLogin(user);
  });
  if(!externalAuthUi&&form)form.addEventListener('submit',async e=>{e.preventDefault();msg.textContent='로그인 중…';try{await auth.signInWithEmailAndPassword(document.getElementById('asfEmail').value.trim(),document.getElementById('asfPassword').value);msg.textContent='';}catch(x){msg.textContent=x.message||'로그인 처리 중 오류가 발생했습니다.';}});
  if(!externalAuthUi)document.getElementById('asfJoin').onclick=async()=>{msg.textContent='계정 등록 중…';try{await auth.createUserWithEmailAndPassword(document.getElementById('asfEmail').value.trim(),document.getElementById('asfPassword').value);msg.textContent='';}catch(x){msg.textContent=x.message||'계정 등록에 실패했습니다.';}};
})();