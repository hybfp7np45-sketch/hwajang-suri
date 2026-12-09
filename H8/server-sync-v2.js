/* AssiFit production server sync v2
 * Login-first restore from serverDataV2/v2.
 * Existing appState/h8 is intentionally not read.
 */
(function(){
  'use strict';
  const ROOT='serverDataV2', MAX_DOC_BYTES=700*1024, CHUNK_SIZE=620*1024;
  const KEYS=['suri.booking.data.v2','suri.booking.preview.v1','suri.booking.settings.v1','suriCustomerSortV2','assifit.hh1.closedWeekdays'];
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
  const stripUndefined=v=>{
    if(Array.isArray(v)) return v.map(stripUndefined);
    if(v&&typeof v==='object') return Object.fromEntries(Object.entries(v).filter(([,x])=>x!==undefined).map(([k,x])=>[k,stripUndefined(x)]));
    return v;
  };
  const jsonSize=v=>new Blob([JSON.stringify(v)]).size;
  const localItems=()=>{
    const a=[];
    for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(!key)continue;const raw=localStorage.getItem(key);a.push({key,value:safeJson(raw)});}
    return a;
  };
  async function collect(){
    const items=localItems(), get=(k,d)=>items.find(x=>x.key===k)?.value??d;
    const booking=get('suri.booking.data.v2',{});
    const settings=get('suri.booking.settings.v1',booking?.settings||{});
    let templates=[];
    try{if(window.CustomDocuments?.all)templates=await window.CustomDocuments.all();}catch(_){}
    const customers=Array.isArray(booking?.customers)?booking.customers:[];
    const bookings=Array.isArray(booking?.reservations)?booking.reservations:[];
    const records=Array.isArray(booking?.treatmentRecords)?booking.treatmentRecords:[];
    const consents=templates.map((x,i)=>({id:cleanId(x.id,'template_'+i),type:'documentTemplate',...x}));
    const palettes=items.filter(x=>/(brow|lip|palette)/i.test(x.key)).map((x,i)=>({id:cleanId(x.key,'palette_'+i),sourceKey:x.key,value:x.value}));
    const appState=items.filter(x=>!KEYS.includes(x.key)&&x.key!=='suri.booking.data.v2'&&!/(brow|lip|palette)/i.test(x.key)).map(x=>({id:cleanId(x.key),key:x.key,value:x.value}));
    return {customers,bookings,records,consents,palettes,appState,settings,counts:{customers:customers.length,bookings:bookings.length,records:records.length,consents:consents.length,palettes:palettes.length,appState:appState.length}};
  }
  let root=null, loading=true, syncTimer=0, syncBusy=false, ready=false;
  function getRoot(){const u=window.assifitCloud?.auth?.currentUser;if(!u||!window.assifitCloud?.db)throw new Error('로그인이 필요합니다.');return window.assifitCloud.db.collection('shops').doc(u.uid).collection(ROOT).doc('v2');}
  async function writeEntity(collection,id,data,migrationId){
    const ref=root.collection(collection).doc(cleanId(id));
    const payload=stripUndefined(encodeNested({...clone(data),_schemaVersion:2,_migrationId:migrationId,_savedAt:now()}));
    if(jsonSize(payload)<=MAX_DOC_BYTES){await ref.set(payload,{merge:true});return;}
    const text=JSON.stringify(payload), total=Math.ceil(text.length/CHUNK_SIZE);
    await ref.set({_schemaVersion:2,_migrationId:migrationId,_savedAt:now(),_chunked:true,_chunkCount:total,_bytes:text.length},{merge:true});
    for(let i=0;i<total;i++)await ref.collection('chunks').doc(String(i+1).padStart(5,'0')).set({index:i+1,data:text.slice(i*CHUNK_SIZE,(i+1)*CHUNK_SIZE),_migrationId:migrationId});
  }
  async function saveAll(){
    if(!ready||loading||syncBusy)return;
    const before=await collect();
    const hasDeviceData=before.customers.length||before.bookings.length||before.records.length||before.consents.length||before.palettes.length||before.appState.length;
    if(!hasDeviceData)return;
    syncBusy=true;
    try{
      const d=await collect(), id='sync_'+Date.now();
      for(const x of d.customers)await writeEntity('customers',x.id||crypto.randomUUID(),{id:x.id||crypto.randomUUID(),...x},id);
      for(const x of d.bookings)await writeEntity('bookings',x.id||crypto.randomUUID(),{id:x.id||crypto.randomUUID(),...x},id);
      for(const x of d.records)await writeEntity('treatmentRecords',x.id||crypto.randomUUID(),{id:x.id||crypto.randomUUID(),...x},id);
      for(const x of d.consents)await writeEntity('consents',x.id,x,id);
      for(const x of d.palettes)await writeEntity('palettes',x.id,x,id);
      for(const x of d.appState)await writeEntity('appState',x.id,x,id);
      await root.collection('appState').doc('settings').set({_schemaVersion:2,value:encodeNested(d.settings),_savedAt:now()},{merge:true});
      await root.collection('meta').doc('current').set({schemaVersion:2,counts:d.counts,updatedAt:now(),source:'automatic-sync'},{merge:true});
    }catch(e){console.warn('어시핏 서버 자동 저장 실패',e);}
    finally{syncBusy=false;}
  }
  const scheduleSave=()=>{if(loading||!ready)return;clearTimeout(syncTimer);syncTimer=setTimeout(saveAll,700);};
  async function readEntity(collection,id){
    const ref=root.collection(collection).doc(id), snap=await ref.get();if(!snap.exists)return null;
    const v=snap.data();if(!v._chunked)return decodeNested(v);
    const c=await ref.collection('chunks').orderBy('index').get();return decodeNested(safeJson(c.docs.map(x=>x.data().data||'').join('')));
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
    return {meta,customers,bookings,records,consents,palettes,appState,settings:settings.exists?decodeNested(settings.data().value):{}};
  }
  const stampValue=v=>v&&typeof v.toMillis==='function'?String(v.toMillis()):String(v||'');
  const syncToken=m=>{
    const c=m?.counts||{};
    return [stampValue(m?.updatedAt),c.customers||0,c.bookings||0,c.records||0,c.consents||0,c.palettes||0,c.appState||0].join(':');
  };
  const markerKey=uid=>'assifit.serverDataV2.applied.'+uid;
  async function restore(s){
    loading=true;
    nativeSet.call(localStorage,'suri.booking.data.v2',JSON.stringify({version:2,customers:s.customers,reservations:s.bookings,treatmentRecords:s.records,settings:s.settings||{}}));
    nativeSet.call(localStorage,'suri.booking.settings.v1',JSON.stringify(s.settings||{}));
    for(const x of s.appState||[])if(x.key)nativeSet.call(localStorage,x.key,JSON.stringify(x.value));
    for(const x of s.palettes||[])if(x.sourceKey)nativeSet.call(localStorage,x.sourceKey,JSON.stringify(x.value));
    if(window.CustomDocuments?.put)for(const x of s.consents||[])await window.CustomDocuments.put(x);
  }
  async function onLogin(user){
    root=window.assifitCloud.db.collection('shops').doc(user.uid).collection(ROOT).doc('v2');
    try{
      const metaSnap=await root.collection('meta').doc('current').get();
      if(metaSnap.exists){
        const meta=metaSnap.data();
        // The meta count can be stale after an Excel import. Read the real entity
        // collections and use their actual sizes as the source of truth.
        const s=await snapshot(meta);
        const actualCounts={
          customers:s.customers.length,bookings:s.bookings.length,records:s.records.length,
          consents:s.consents.length,palettes:s.palettes.length,appState:s.appState.length
        };
        const actualMeta={...meta,counts:actualCounts};
        const token=syncToken(actualMeta), marker=localStorage.getItem(markerKey(user.uid)), forceRestore=new URLSearchParams(location.search).get('sync')==='force';
        const local=await collect();
        const aligned=['customers','bookings','records','consents','palettes','appState'].every(k=>Number(actualCounts[k])===Number(local.counts[k]));
        if(forceRestore||marker!==token||!aligned){
          await restore(s);
          nativeSet.call(localStorage,markerKey(user.uid),token);
          await root.collection('meta').doc('current').set({counts:actualCounts,verifiedAt:now()},{merge:true});
          loading=false;ready=false;
          const reloadKey='assifit.serverDataV2.reload.'+user.uid;
          if(sessionStorage.getItem(reloadKey)!==token){
            sessionStorage.setItem(reloadKey,token);
            const u=new URL(location.href);
            u.searchParams.set('sync',String(Date.now()));
            location.replace(u.toString());return;
          }
          console.warn('어시핏 서버 데이터는 복구했지만 화면 새로고침을 반복하지 않습니다.');
          return;
        }
        sessionStorage.removeItem('assifit.serverDataV2.reload.'+user.uid);
        loading=false;ready=true;
        return;
      }
      loading=false;ready=true;await saveAll();
      setTimeout(()=>window.assifitCloud?.rescheduleAll?.(),300);
    }catch(e){loading=false;ready=false;console.warn('어시핏 서버 자동 복구 실패',e);}
  }
  function installStorageHook(){
    Storage.prototype.setItem=function(k,v){nativeSet.call(this,k,v);if(this===localStorage&&KEYS.includes(k))scheduleSave();};
  }
  const cloudButton=document.getElementById('asfCloud'),gate=document.getElementById('asfAuth'),form=document.getElementById('asfAuthForm'),msg=document.getElementById('asfAuthMsg');
  const cfg={apiKey:'AIzaSyD-qWYZltsXn7gfuElWByJZr_0by6oeadQ',authDomain:'makeupsuri-auth-test-16e83.firebaseapp.com',projectId:'makeupsuri-auth-test-16e83',storageBucket:'makeupsuri-auth-test-16e83.firebasestorage.app',messagingSenderId:'181043915599',appId:'1:181043915599:web:51804e8066d2d73a1ab33a'};
  const app=firebase.apps.length?firebase.app():firebase.initializeApp(cfg),auth=firebase.auth(),db=firebase.firestore();
  window.assifitCloud={auth,db,push:saveAll,signOut:()=>auth.signOut(),schedule:async p=>firebase.app().functions('asia-northeast3').httpsCallable('scheduleAssifitReminder')(p),rescheduleAll:async()=>{}};
  cloudButton.onclick=()=>auth.currentUser?auth.signOut():(gate.hidden=false);
  auth.onAuthStateChanged(async user=>{if(!user){loading=false;ready=false;gate.hidden=false;cloudButton.textContent='로그인';return;}gate.hidden=true;cloudButton.textContent='로그아웃';installStorageHook();await onLogin(user);});
  form.addEventListener('submit',async e=>{e.preventDefault();msg.textContent='로그인 중…';try{await auth.signInWithEmailAndPassword(document.getElementById('asfEmail').value.trim(),document.getElementById('asfPassword').value);msg.textContent='';}catch(x){msg.textContent=x.message||'로그인 처리 중 오류가 발생했습니다.';}});
  document.getElementById('asfJoin').onclick=async()=>{msg.textContent='계정 등록 중…';try{await auth.createUserWithEmailAndPassword(document.getElementById('asfEmail').value.trim(),document.getElementById('asfPassword').value);msg.textContent='';}catch(x){msg.textContent=x.message||'계정 등록에 실패했습니다.';}};
})();