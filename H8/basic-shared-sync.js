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
    if(s?.palette!==null&&s?.palette!==undefined)localStorage.setItem(PALETTE_KEY,JSON.stringify(s.palette));
    if(s?.combinations!==null&&s?.combinations!==undefined)localStorage.setItem(COMBOS_KEY,JSON.stringify(s.combinations));
    for(const [k,v] of Object.entries(s?.browSettings||{}))localStorage.setItem(k,JSON.stringify(v));
    for(const [k,v] of Object.entries(s?.lipSettings||{}))localStorage.setItem(k,JSON.stringify(v));
  };
  let last='';
  const save=async()=>{
    const info=codeInfo();if(!info?.code||!deviceId()||!window.firebase?.app)return;
    const state=selectedState(), stamp=stateHash(state);if(stamp===last)return;last=stamp;
    try{await firebase.app().functions('asia-northeast3').httpsCallable('setAssifitBasicSharedState')({code:info.code,deviceId:deviceId(),state});}catch(e){console.warn('베이직 공유 설정 저장 실패',e);}
  };
  const load=async()=>{
    const info=codeInfo();if(!info?.code||!deviceId()||!window.firebase?.app)return;
    try{
      const r=await firebase.app().functions('asia-northeast3').httpsCallable('getAssifitBasicSharedState')({code:info.code,deviceId:deviceId()});
      const s=r.data?.state||{};if(Object.keys(s).length){applyState(s);last=stateHash(selectedState());}
      else await save();
    }catch(e){console.warn('베이직 공유 설정 불러오기 실패',e);}
  };
  function install(){
    const native=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){native.call(this,k,v);if(this===localStorage&&(/brow|eyebrow|lip|palette|combination/i.test(k)))setTimeout(save,400);};
    window.addEventListener('storage',()=>setTimeout(save,100));
    load();setInterval(save,3000);
    window.assifitBasicShared={save,load};
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();