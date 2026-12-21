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
    const settings=(booking&&booking.settings&&Object.keys(booking.settings).length)?booking.settings:get('suri.booking.settings.v1',{});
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
        setTimeout(()=>window.assifitCloud?.rescheduleAll?.(),300);
        return;
      }
      loading=false;ready=true;await saveAll();
      setTimeout(()=>window.assifitCloud?.rescheduleAll?.(),300);
    }catch(e){loading=false;ready=false;console.warn('어시핏 서버 자동 복구 실패',e);}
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
  window.assifitCloud={auth,db,push:saveAll,signOut:()=>auth.signOut(),schedule:async p=>firebase.app().functions('asia-northeast3').httpsCallable('scheduleAssifitReminder')(p),cancelMessage:async p=>firebase.app().functions('asia-northeast3').httpsCallable('cancelAssifitMessage')(p),listAlimtalkTemplates,listAlimtalkRequests,requestAlimtalkTemplate,rescheduleAll};
  /* 일반(베이직·스탠다드) 홈은 basic-account-auth가 #asfAuth 로그인 UI를 다시 그리므로
     그때는 로그인 폼 이벤트를 서버 동기화가 직접 잡지 않는다(로그인 상태만 받아서 동기화). */
  const externalAuthUi=Boolean(window.ASSIFIT_CONFIG&&window.ASSIFIT_CONFIG.mode==='general-web');
  if(!externalAuthUi&&cloudButton)cloudButton.onclick=()=>auth.currentUser?auth.signOut():(gate.hidden=false);
  auth.onAuthStateChanged(async user=>{
    if(!user){loading=false;ready=false;if(!externalAuthUi&&gate)gate.hidden=false;if(cloudButton)cloudButton.textContent='로그인';return;}
    if(!externalAuthUi){if(gate)gate.hidden=true;if(cloudButton)cloudButton.textContent='로그아웃';}
    installStorageHook();await onLogin(user);
  });
  if(!externalAuthUi&&form)form.addEventListener('submit',async e=>{e.preventDefault();msg.textContent='로그인 중…';try{await auth.signInWithEmailAndPassword(document.getElementById('asfEmail').value.trim(),document.getElementById('asfPassword').value);msg.textContent='';}catch(x){msg.textContent=x.message||'로그인 처리 중 오류가 발생했습니다.';}});
  if(!externalAuthUi)document.getElementById('asfJoin').onclick=async()=>{msg.textContent='계정 등록 중…';try{await auth.createUserWithEmailAndPassword(document.getElementById('asfEmail').value.trim(),document.getElementById('asfPassword').value);msg.textContent='';}catch(x){msg.textContent=x.message||'계정 등록에 실패했습니다.';}};
})();