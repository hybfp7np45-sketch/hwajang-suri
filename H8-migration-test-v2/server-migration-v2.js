/* AssiFit server migration v2
 * Test-only. Per-entity Firestore storage with guarded restore.
 * Uses shops/{uid}/serverDataV2 and never deletes old data.
 */
(function(){
  'use strict';
  const ROOT='serverDataV2', MAX_DOC_BYTES=700*1024, BATCH_LIMIT=400;
  const $=id=>document.getElementById(id);
  const safeJson=value=>{try{return JSON.parse(value);}catch(_){return value;}};
  const jsonSize=value=>new Blob([JSON.stringify(value)]).size;
  const cleanId=(value,fallback)=>String(value||fallback||crypto.randomUUID()).replace(/[^a-zA-Z0-9_-]/g,'_').slice(0,120);
  const clone=value=>safeJson(JSON.stringify(value));
  const timestamp=()=>new Date().toISOString();
  const NESTED_ARRAY_PREFIX='__ASSIFIT_NESTED_ARRAY_JSON__:';
  const encodeNestedArrays=value=>{
    if(Array.isArray(value)){
      return value.map(item=>Array.isArray(item)
        ?NESTED_ARRAY_PREFIX+JSON.stringify(item)
        :encodeNestedArrays(item));
    }
    if(value&&typeof value==='object'){
      return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,encodeNestedArrays(item)]));
    }
    return value;
  };
  const decodeNestedArrays=value=>{
    if(typeof value==='string'&&value.startsWith(NESTED_ARRAY_PREFIX)){
      const parsed=safeJson(value.slice(NESTED_ARRAY_PREFIX.length));
      return parsed===value.slice(NESTED_ARRAY_PREFIX.length)?value:decodeNestedArrays(parsed);
    }
    if(Array.isArray(value)) return value.map(decodeNestedArrays);
    if(value&&typeof value==='object'){
      return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,decodeNestedArrays(item)]));
    }
    return value;
  };
  const encode=value=>JSON.stringify(encodeNestedArrays(value));
  const decode=value=>decodeNestedArrays(typeof value==='string'?safeJson(value):value);

  function localItems(){
    const items=[];
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(!key) continue;
      const raw=localStorage.getItem(key);
      items.push({key,value:safeJson(raw),raw});
    }
    return items;
  }

  async function collectLocal(){
    const items=localItems();
    const get=(key,alt)=>items.find(x=>x.key===key)?.value??alt;
    const booking= get('suri.booking.data.v2',{});
    const settings=get('suri.booking.settings.v1',booking?.settings||{});
    let templates=[];
    try{if(window.CustomDocuments?.all)templates=await window.CustomDocuments.all();}catch(_){}
    const customers=Array.isArray(booking?.customers)?booking.customers:[];
    const bookings=Array.isArray(booking?.reservations)?booking.reservations:[];
    const records=Array.isArray(booking?.treatmentRecords)?booking.treatmentRecords:[];
    const consents=templates.map((x,i)=>({id:cleanId(x.id,'template_'+i),type:'documentTemplate',...x}));
    const palettes=items.filter(x=>/(brow|lip|palette)/i.test(x.key)).map((x,i)=>({
      id:cleanId(x.key,'palette_'+i),sourceKey:x.key,value:x.value
    }));
    const appState=items.filter(x=>x.key!=='suri.booking.data.v2'&&x.key!=='suri.booking.settings.v1'&&!/(brow|lip|palette)/i.test(x.key))
      .map(x=>({id:cleanId(x.key),key:x.key,value:x.value}));
    return {
      customers,bookings,records,consents,palettes,appState,
      settings,
      counts:{customers:customers.length,bookings:bookings.length,records:records.length,consents:consents.length,palettes:palettes.length,appState:appState.length},
      exportedAt:timestamp()
    };
  }

  function shopRef(){
    const cloud=window.assifitCloud;
    const user=cloud?.auth?.currentUser;
    if(!user||!cloud?.db) throw new Error('먼저 테스트 계정으로 로그인해 주세요.');
    return {user,root:cloud.db.collection('shops').doc(user.uid).collection(ROOT).doc('v2')};
  }

  function stripUndefined(value){
    if(Array.isArray(value)) return value.map(stripUndefined);
    if(value&&typeof value==='object') return Object.fromEntries(Object.entries(value).filter(([,v])=>v!==undefined).map(([k,v])=>[k,stripUndefined(v)]));
    return value;
  }

  async function writeEntity(root,collection,id,data,migrationId){
    const ref=root.collection(collection).doc(cleanId(id));
    const payload=stripUndefined(encodeNestedArrays({...clone(data),_schemaVersion:2,_migrationId:migrationId,_savedAt:timestamp()}));
    if(jsonSize(payload)<=MAX_DOC_BYTES){
      await ref.set(payload,{merge:true});
      return {docs:1,chunks:0};
    }
    const text=encode(payload),chunkSize=620*1024,total=Math.ceil(text.length/chunkSize);
    await ref.set({_schemaVersion:2,_migrationId:migrationId,_savedAt:timestamp(),_chunked:true,_chunkCount:total,_bytes:text.length},{merge:true});
    for(let i=0;i<total;i++){
      await ref.collection('chunks').doc(String(i+1).padStart(5,'0')).set({index:i+1,data:text.slice(i*chunkSize,(i+1)*chunkSize),_migrationId:migrationId});
    }
    return {docs:1,chunks:total};
  }

  async function writeMany(root,collection,rows,migrationId){
    let docs=0,chunks=0;
    for(let i=0;i<rows.length;i+=BATCH_LIMIT){
      const group=rows.slice(i,i+BATCH_LIMIT);
      for(const row of group){
        const result=await writeEntity(root,collection,row.id,row,migrationId);
        docs+=result.docs;chunks+=result.chunks;
      }
    }
    return {docs,chunks};
  }

  async function migrate(){
    const {user,root}=shopRef();
    const data=await collectLocal();
    const migrationId='mig_'+Date.now()+'_'+Math.random().toString(36).slice(2,8);
    await root.collection('migrationRuns').doc(migrationId).set({status:'started',migrationId,sourceDevice:navigator.userAgent.slice(0,180),sourceAccount:user.email||'',counts:data.counts,startedAt:timestamp()});
    const result={};
    result.customers=await writeMany(root,'customers',data.customers.map(x=>({id:x.id||crypto.randomUUID(),...x})),migrationId);
    result.bookings=await writeMany(root,'bookings',data.bookings.map(x=>({id:x.id||crypto.randomUUID(),...x})),migrationId);
    result.records=await writeMany(root,'treatmentRecords',data.records.map(x=>({id:x.id||crypto.randomUUID(),...x})),migrationId);
    result.consents=await writeMany(root,'consents',data.consents,migrationId);
    result.palettes=await writeMany(root,'palettes',data.palettes,migrationId);
    result.appState=await writeMany(root,'appState',data.appState,migrationId);
    await root.collection('appState').doc('settings').set({_schemaVersion:2,value:data.settings,_migrationId:migrationId,_savedAt:timestamp()},{merge:true});
    await root.doc('meta').collection('profile').doc('current').set({schemaVersion:2,migrationId,counts:data.counts,updatedAt:timestamp(),source:'device-migration'},{merge:true});
    await root.collection('migrationRuns').doc(migrationId).set({status:'completed',completedAt:timestamp(),result},{merge:true});
    return {migrationId,data,result};
  }

  async function readEntity(ref){
    const snap=await ref.get();
    if(!snap.exists) return null;
    const value=snap.data();
    if(!value._chunked) return decodeNestedArrays(value);
    const chunks=await ref.collection('chunks').orderBy('index').get();
    return decode(chunks.docs.map(x=>x.data().data||'').join(''));
  }

  async function readAll(root,collection){
    const snap=await root.collection(collection).get();
    const rows=[];
    for(const doc of snap.docs){
      if(doc.id==='settings') continue;
      const value=await readEntity(root.collection(collection).doc(doc.id));
      if(value) rows.push(value);
    }
    return rows;
  }

  async function serverSnapshot(){
    const {root}=shopRef();
    const meta=await root.doc('meta').collection('profile').doc('current').get();
    const settings=await root.collection('appState').doc('settings').get();
    return {
      meta:meta.exists?meta.data():null,
      customers:await readAll(root,'customers'),
      bookings:await readAll(root,'bookings'),
      records:await readAll(root,'treatmentRecords'),
      consents:await readAll(root,'consents'),
      palettes:await readAll(root,'palettes'),
      appState:await readAll(root,'appState'),
      settings:settings.exists?settings.data().value:null
    };
  }

  function localIsEmpty(){
    const booking=safeJson(localStorage.getItem('suri.booking.data.v2')||'null');
    return !(booking&&(booking.customers?.length||booking.reservations?.length||booking.treatmentRecords?.length));
  }

  async function restoreToEmptyDevice(){
    const snap=await serverSnapshot();
    if(!snap.meta) throw new Error('서버에 이전된 데이터가 없습니다.');
    if(!localIsEmpty()) throw new Error('현재 기기에 데이터가 있어 자동 복구를 중단했습니다. 먼저 기기 백업을 확인해 주세요.');
    const booking={customers:snap.customers,reservations:snap.bookings,treatmentRecords:snap.records,settings:snap.settings||{}};
    localStorage.setItem('suri.booking.data.v2',JSON.stringify(booking));
    if(snap.settings)localStorage.setItem('suri.booking.settings.v1',JSON.stringify(snap.settings));
    for(const row of snap.appState||[]){
      if(row.key&&row.value!==undefined)localStorage.setItem(row.key,JSON.stringify(row.value));
    }
    if(window.CustomDocuments?.put) for(const row of snap.consents||[]) await window.CustomDocuments.put(row);
    return snap;
  }

  function panel(){
    if($('asfServerMigrationPanel')) return;
    const style=document.createElement('style');
    style.textContent='#asfServerMigrationPanel{position:fixed;inset:0;z-index:99997;background:#17364e70;display:grid;place-items:center;padding:18px;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",sans-serif}.asf-server-card{width:min(500px,100%);max-height:88vh;overflow:auto;background:#fff;border-radius:20px;padding:20px;color:#29475c;box-shadow:0 16px 55px #1235}.asf-server-card h2{margin:0 0 8px;font-size:19px}.asf-server-card p{font-size:13px;line-height:1.6;color:#6c8492}.asf-server-counts{white-space:pre-wrap;background:#f4f9fc;border-radius:10px;padding:12px;font:12px ui-monospace,monospace;line-height:1.7}.asf-server-actions{display:grid;gap:8px;margin:15px 0}.asf-server-actions button,.asf-server-close{border:1px solid #b9d8e6;border-radius:10px;background:#f5fbfe;color:#2c789b;padding:11px;font:600 13px inherit}.asf-server-close{width:100%;background:#edf3f6;color:#526f80}.asf-server-status{min-height:22px;color:#b1646b;font-size:12px}';
    document.head.appendChild(style);
    const open=document.createElement('button');
    open.id='asfServerMigrationButton';open.type='button';open.textContent='서버 데이터 이전 테스트';
    Object.assign(open.style,{position:'fixed',right:'14px',bottom:'64px',zIndex:'99996',border:'1px solid #91bfd3',borderRadius:'18px',padding:'10px 14px',background:'#fff',color:'#2c789b',font:'600 12px -apple-system,BlinkMacSystemFont,sans-serif',boxShadow:'0 4px 14px #1c516322'});
    open.onclick=async()=>{const result=await localSummary();show(result);};
    document.body.appendChild(open);
  }

  async function localSummary(){return {local:await collectLocal(),server:null};}
  function countText(data){
    if(!data) return '아직 조회하지 않았습니다.';
    const c=data.counts||{};
    return Object.entries(c).map(([k,v])=>k+': '+v).join('\n');
  }
  function show(state){
    const old=$('asfServerMigrationPanel');if(old)old.remove();
    const panel=document.createElement('div');panel.id='asfServerMigrationPanel';
    panel.innerHTML='<div class="asf-server-card"><h2>서버 데이터 이전 테스트</h2><p>테스트 계정 전용입니다. 기존 서버 데이터는 삭제하지 않으며, 현재 기기 데이터도 자동으로 지우지 않습니다.</p><div class="asf-server-counts" id="asfServerCounts">기기 데이터\n'+countText(state.local)+'</div><div class="asf-server-actions"><button id="asfMigrate">기기 데이터를 서버에 낱개 저장</button><button id="asfRead">서버 데이터 개수 확인</button><button id="asfRestore">빈 기기에서 서버 데이터 불러오기</button></div><p class="asf-server-status" id="asfServerStatus"></p><button class="asf-server-close" id="asfServerClose">닫기</button></div>';
    document.body.appendChild(panel);
    const status=$('asfServerStatus'),counts=$('asfServerCounts');
    $('asfServerClose').onclick=()=>panel.remove();
    $('asfMigrate').onclick=async()=>{if(!window.assifitCloud?.auth?.currentUser){status.textContent='먼저 테스트 계정으로 로그인해 주세요.';return;}if(!confirm('백업 파일이 확인된 상태에서만 서버 이전을 시작하세요. 기존 서버 문서는 삭제되지 않습니다.'))return;status.textContent='서버에 낱개 문서로 저장 중…';try{const result=await migrate();status.textContent='서버 이전 완료: '+result.migrationId;counts.textContent='기기 데이터\n'+countText(result.data)+'\n\n서버 저장 완료\n'+JSON.stringify(result.result,null,2);}catch(e){status.textContent='이전 실패: '+(e.message||e);}};
    $('asfRead').onclick=async()=>{status.textContent='서버 데이터 조회 중…';try{const snap=await serverSnapshot();counts.textContent='서버 데이터\n'+JSON.stringify(snap.meta?.counts||{},null,2)+'\n\n계정: '+(window.assifitCloud?.auth?.currentUser?.email||'');status.textContent='서버 데이터를 확인했습니다.';}catch(e){status.textContent='조회 실패: '+(e.message||e);}};
    $('asfRestore').onclick=async()=>{if(!confirm('현재 기기가 비어 있을 때만 서버 데이터를 불러옵니다. 계속할까요?'))return;status.textContent='서버 데이터 불러오는 중…';try{const snap=await restoreToEmptyDevice();status.textContent='복구 완료. 화면을 새로고침하면 서버 데이터가 표시됩니다.';counts.textContent='복구한 서버 데이터\n'+JSON.stringify(snap.meta?.counts||{},null,2);}catch(e){status.textContent='복구 중단: '+(e.message||e);}};
  }

  function waitForCloud(){
    if(window.assifitCloud?.auth){panel();return;}
    setTimeout(waitForCloud,300);
  }
  window.AssifitServerMigrationV2={collectLocal,migrate,serverSnapshot,restoreToEmptyDevice};
  waitForCloud();
})();