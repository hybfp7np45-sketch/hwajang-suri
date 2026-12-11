/* AssiFit Basic shared settings: no photos, customers, reservations, signed consent records, or files. */
(function(){
  'use strict';
  const PURCHASE_KEY='assifit.general.purchase.v1';
  const PALETTE_KEY='suri.L2.myPalette.v1';
  const COMBOS_KEY='hwajang-suri-h3-document-combinations-v1';
  const nativeSetItem=Storage.prototype.setItem;
  const nativeRemoveItem=Storage.prototype.removeItem;
  const stateHash=v=>{try{return JSON.stringify(v)}catch(_){return ''}};
  const readJson=k=>{try{const v=JSON.parse(localStorage.getItem(k)||'null');return v}catch(_){return null}};
  const simpleValue=v=>{const raw=stateHash(v);return raw&&raw.length<100000&&!/data:|base64|blob|ArrayBuffer/i.test(raw)?v:null};
  const codeInfo=()=>{try{return JSON.parse(localStorage.getItem(PURCHASE_KEY)||'null')}catch(_){return null}};
  const deviceId=()=>localStorage.getItem('assifit.general.deviceId')||'';
  /* firebase 앱이 아직 initializeApp 전이면 app()/auth()가 던진다. 준비될 때까지만 짧게 기다린다. */
  const firebaseReady=()=>!!(window.firebase&&window.firebase.apps&&window.firebase.apps.length);
  const waitFirebase=async(ms=8000)=>{const start=Date.now();while(Date.now()-start<ms){if(firebaseReady())return true;await new Promise(r=>setTimeout(r,150));}return firebaseReady();};
  const currentUser=()=>{try{return firebaseReady()?window.firebase.auth().currentUser:null}catch(_){return null}};
  const isBlank=v=>v===null||v===undefined||(typeof v==='string'&&!v.trim())||(Array.isArray(v)&&v.length===0)||(typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===0);
  const hasData=v=>!isBlank(v);
  const selectedState=()=>{
    const browSettings={},lipSettings={};
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);if(!key)continue;
      if(key===PALETTE_KEY||key===COMBOS_KEY||/assifit\.general\.deviceId|assifit\.general\.purchase/i.test(key))continue;
      if(!/(brow|eyebrow)/i.test(key)&&!/(^|[._-])lip([._-]|$)/i.test(key))continue;
      const value=simpleValue(readJson(key));if(value===null)continue;
      if(/(brow|eyebrow)/i.test(key))browSettings[key]=value;else lipSettings[key]=value;
    }
    return {palette:simpleValue(readJson(PALETTE_KEY)),combinations:simpleValue(readJson(COMBOS_KEY)),browSettings,lipSettings};
  };
  const isStateEmpty=state=>!state.combinations&&!state.palette&&Object.keys(state.browSettings||{}).length===0&&Object.keys(state.lipSettings||{}).length===0;
  /* 최초 서버 불러오기가 끝나기 전에는 절대 저장하지 않는다(빈 기기가 서버 값을 null로 덮어쓰는 사고 방지). */
  let initialLoadDone=false;
  let needsPush=false;
  let loading=false;
  let last='';
  let retryAt=0;
  let serverState=null;
  const pendingDeletes=new Set();
  /* 서버 값 적용: 서버가 비어 있으면 이 기기의 데이터를 지우지 않고 그대로 살려 둔다. */
  const applyState=s=>{
    let changed=false,keepLocal=false;
    const put=(key,value)=>{const next=JSON.stringify(value);if(localStorage.getItem(key)===next)return;nativeSetItem.call(localStorage,key,next);changed=true;};
    const remove=k=>{if(localStorage.getItem(k)===null)return;nativeRemoveItem.call(localStorage,k);changed=true;};
    const slot=(key,incoming)=>{
      if(incoming===undefined)return;
      if(isBlank(incoming)){
        if(localStorage.getItem(key)===null)return;
        if(hasData(readJson(key))){keepLocal=true;return;}
        remove(key);return;
      }
      put(key,incoming);
    };
    slot(PALETTE_KEY,s&&s.palette);
    slot(COMBOS_KEY,s&&s.combinations);
    const syncSettings=(remote,kind)=>{
      const incoming=remote&&typeof remote==='object'&&Object.keys(remote).length?remote:null;
      const isKind=kind==='brow'?k=>/(brow|eyebrow)/i.test(k):k=>/(^|[._-])lip([._-]|$)/i.test(k);
      const localKeys=[];
      for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(!k||!isKind(k))continue;localKeys.push(k);}
      if(incoming)for(const [k,v] of Object.entries(incoming))slot(k,v);
      for(const k of localKeys){
        if(incoming&&Object.prototype.hasOwnProperty.call(incoming,k))continue;
        if(!incoming){if(hasData(readJson(k)))keepLocal=true;continue;}
        remove(k);
      }
    };
    syncSettings(s&&s.browSettings,'brow');
    syncSettings(s&&s.lipSettings,'lip');
    return {changed,keepLocal};
  };
  /* 올릴 값: 이 기기에 없는 항목은 마지막으로 받은 서버 값을 그대로 다시 올린다(모르는 값을 null로 지우지 않음). */
  const buildState=()=>{
    const local=selectedState();
    const server=serverState&&typeof serverState==='object'?serverState:{};
    const out={palette:local.palette,combinations:local.combinations,browSettings:local.browSettings,lipSettings:local.lipSettings};
    const fillSlot=(key,name)=>{if(isBlank(out[name])&&!pendingDeletes.has(key)&&hasData(server[name]))out[name]=server[name];};
    fillSlot(PALETTE_KEY,'palette');
    fillSlot(COMBOS_KEY,'combinations');
    const fillSettings=name=>{
      const remote=server[name];if(!remote||typeof remote!=='object')return;
      for(const [k,v] of Object.entries(remote)){
        if(Object.prototype.hasOwnProperty.call(out[name],k))continue;
        if(pendingDeletes.has(k))continue;
        out[name][k]=v;
      }
    };
    fillSettings('browSettings');
    fillSettings('lipSettings');
    return out;
  };
  const save=async()=>{
    if(!initialLoadDone||loading)return;
    if(Date.now()<retryAt)return;
    if(!firebaseReady())return;
    const user=currentUser();
    const info=codeInfo();if((user?false:(!info?.code||!deviceId())))return;
    const local=selectedState();
    if(isStateEmpty(local)&&pendingDeletes.size===0){needsPush=false;last=stateHash(local);return;}
    const state=buildState(),stamp=stateHash(state);
    if(stamp===last&&!needsPush)return;
    last=stamp;needsPush=false;
    try{
      const fn=user?'setAssifitBasicSharedStateByUser':'setAssifitBasicSharedState';
      const payload=user?{state}:{code:info.code,deviceId:deviceId(),state};
      await firebase.app().functions('asia-northeast3').httpsCallable(fn)(payload);
      serverState=state;pendingDeletes.clear();retryAt=0;
    }catch(e){console.warn('베이직 공유 설정 저장 실패',e);needsPush=true;retryAt=Date.now()+15000;}
  };
  const fetchState=async()=>{
    if(!window.firebase)return null;
    if(!firebaseReady()&&!(await waitFirebase()))return null;
    const user=currentUser();
    const info=codeInfo();
    if(user?false:(!info?.code||!deviceId()))return null;
    const fn=user?'getAssifitBasicSharedStateByUser':'getAssifitBasicSharedState';
    const payload=user?{}:{code:info.code,deviceId:deviceId()};
    const r=await firebase.app().functions('asia-northeast3').httpsCallable(fn)(payload);
    return r.data?.state&&typeof r.data.state==='object'?r.data.state:{};
  };
  const permanentError=e=>/permission-denied|unauthenticated|not-found|invalid-argument|failed-precondition|resource-exhausted/.test(String(e?.code||''));
  const loadOnce=async()=>{
    if(loading)return;
    loading=true;
    try{
      let state,attempts=0;const delays=[4000,10000,25000];
      for(;;){
        try{state=await fetchState();break;}
        catch(e){
          console.warn('베이직 공유 설정 불러오기 실패',e);
          if(permanentError(e)||attempts>=delays.length)break;
          await new Promise(r=>setTimeout(r,delays[attempts]));attempts++;
        }
      }
      if(state===null||state===undefined)return;
      serverState=state;
      const applied=applyState(state);
      last=stateHash(selectedState());
      const serverHasData=hasData(state.palette)||hasData(state.combinations)
        ||Object.keys(state.browSettings&&typeof state.browSettings==='object'?state.browSettings:{}).length>0
        ||Object.keys(state.lipSettings&&typeof state.lipSettings==='object'?state.lipSettings:{}).length>0;
      if(applied.keepLocal||(!serverHasData&&!isStateEmpty(selectedState())))needsPush=true;
      if(applied.changed&&document.getElementById('homeDocuments')){
        const refreshKey='assifit.basic.shared-home-refresh',stamp=last;
        if(sessionStorage.getItem(refreshKey)!==stamp){sessionStorage.setItem(refreshKey,stamp);location.reload();}
      }
    }catch(e){console.warn('베이직 공유 설정 불러오기 실패',e);}
    finally{loading=false;initialLoadDone=true;if(needsPush)setTimeout(save,0);}
  };
  let loadChain=Promise.resolve();
  const load=()=>{loadChain=loadChain.then(loadOnce,loadOnce);return loadChain;};
  function install(){
    Storage.prototype.setItem=function(k,v){
      nativeSetItem.call(this,k,v);
      if(this!==localStorage)return;
      if(!/brow|eyebrow|lip|palette|combination/i.test(k))return;
      pendingDeletes.delete(k);setTimeout(save,400);
    };
    Storage.prototype.removeItem=function(k){
      nativeRemoveItem.call(this,k);
      if(this!==localStorage)return;
      if(!/brow|eyebrow|lip|palette|combination/i.test(k))return;
      if(initialLoadDone)pendingDeletes.add(k);
      setTimeout(save,0);
    };
    window.addEventListener('storage',()=>setTimeout(save,100));
    load();setInterval(save,3000);
    window.assifitBasicShared={save,load,get ready(){return initialLoadDone;}};
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();
