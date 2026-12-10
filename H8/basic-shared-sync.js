/* AssiFit Basic shared settings: no photos, customers, reservations, signed consent records, or files. */
(function(){
  'use strict';
  const PURCHASE_KEY='assifit.general.purchase.v1';
  const PALETTE_KEY='suri.L2.myPalette.v1';
  const COMBOS_KEY='hwajang-suri-h3-document-combinations-v1';
  const stateHash=v=>{try{return JSON.stringify(v)}catch(_){return ''}};
  const readJson=k=>{try{const v=JSON.parse(localStorage.getItem(k)||'null');return v}catch(_){return null}};
  const simpleValue=v=>{const raw=stateHash(v);return raw&&raw.length<100000&&!/data:|base64|blob|ArrayBuffer/i.test(raw)?v:null};
  const codeInfo=()=>{try{return JSON.parse(localStorage.getItem(PURCHASE_KEY)||'null')}catch(_){return null}};
  const deviceId=()=>localStorage.getItem('assifit.general.deviceId')||'';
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
  const applyState=s=>{
    let changed=false;
    const put=(key,value)=>{const next=JSON.stringify(value);if(localStorage.getItem(key)===next)return;localStorage.setItem(key,next);changed=true;};
    const remove=k=>{if(localStorage.getItem(k)===null)return;localStorage.removeItem(k);changed=true;};
    if(s?.palette===null)remove(PALETTE_KEY);else if(s?.palette!==undefined)put(PALETTE_KEY,s.palette);
    if(s?.combinations===null)remove(COMBOS_KEY);else if(s?.combinations!==undefined)put(COMBOS_KEY,s.combinations);
    const syncSettings=(remote,kind)=>{
      const incoming=remote&&typeof remote==='object'?remote:{};
      for(const [k,v] of Object.entries(incoming))put(k,v);
      for(let i=0;i<localStorage.length;i++){
        const k=localStorage.key(i);if(!k)continue;
        const isKind=kind==='brow'?/(brow|eyebrow)/i.test(k):/(^|[._-])lip([._-]|$)/i.test(k);
        if(isKind&&!Object.prototype.hasOwnProperty.call(incoming,k))remove(k);
      }
    };
    syncSettings(s?.browSettings,'brow');
    syncSettings(s?.lipSettings,'lip');
    return changed;
  };
  let last='';
  const save=async()=>{
    const user=window.firebase?.auth?.()?.currentUser;
    const info=codeInfo();if((user?false:(!info?.code||!deviceId()))||!window.firebase?.app)return;
    const state=selectedState(), stamp=stateHash(state);if(stamp===last)return;last=stamp;
    try{const fn=user?'setAssifitBasicSharedStateByUser':'setAssifitBasicSharedState';const payload=user?{state}:{code:info.code,deviceId:deviceId(),state};await firebase.app().functions('asia-northeast3').httpsCallable(fn)(payload);}catch(e){console.warn('베이직 공유 설정 저장 실패',e);}
  };
  const load=async()=>{
    const user=window.firebase?.auth?.()?.currentUser;const info=codeInfo();if((user?false:(!info?.code||!deviceId()))||!window.firebase?.app)return;
    try{
      const fn=user?'getAssifitBasicSharedStateByUser':'getAssifitBasicSharedState';const payload=user?{}:{code:info.code,deviceId:deviceId()};const r=await firebase.app().functions('asia-northeast3').httpsCallable(fn)(payload);
      const s=r.data?.state||{};if(Object.keys(s).length){
        const changed=applyState(s);last=stateHash(selectedState());
        if(changed&&document.getElementById('homeDocuments')){
          const refreshKey='assifit.basic.shared-home-refresh',stamp=last;
          if(sessionStorage.getItem(refreshKey)!==stamp){sessionStorage.setItem(refreshKey,stamp);location.reload();}
        }
      }
      else await save();
    }catch(e){console.warn('베이직 공유 설정 불러오기 실패',e);}
  };
  function install(){
    const native=Storage.prototype.setItem;
    const nativeRemove=Storage.prototype.removeItem;
    Storage.prototype.setItem=function(k,v){native.call(this,k,v);if(this===localStorage&&(/brow|eyebrow|lip|palette|combination/i.test(k)))setTimeout(save,400);};
    Storage.prototype.removeItem=function(k){nativeRemove.call(this,k);if(this===localStorage&&(/brow|eyebrow|lip|palette|combination/i.test(k)))setTimeout(save,0);};
    window.addEventListener('storage',()=>setTimeout(save,100));
    load();setInterval(save,3000);
    window.assifitBasicShared={save,load};
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();
