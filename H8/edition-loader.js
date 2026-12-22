/* ASSIFIT edition gate
 * Basic shares only small settings/templates across two registered devices; premium is separate.
 */
(function(){
  'use strict';
  const config=window.ASSIFIT_CONFIG||{premium:false,premiumReady:false,mode:'general-web'};
  const premiumSelectors=[
    '#myReservations','#myReservationsCard','#hhSchedule',
    '#bkTab-schedule','#bkTab-message','#bkTab-customer','#bkTab-passes','#bkTab-sales','#bkTab-settings',
    '#bkAdd','#bkPaste','#bkPendingRecords'
  ].join(',');
  const TIER_RANK={basic:1,standard:2,premium:3,max:4};
  const TIER_LABEL={basic:'베이직',standard:'스탠다드',premium:'프리미엄',max:'맥스'};
  function bookingAllowed(){
    const account=window.ASSIFIT_ACCOUNT;
    if(!account)return null;
    if(account.isOperator)return true;
    if(account.active!==true||account.expired===true)return false;
    return (TIER_RANK[String(account.tier||'basic').toLowerCase()]||1)>=2;
  }

  function ensureGate(){
    let gate=document.getElementById('assifitPremiumGate');
    if(gate)return gate;
    const style=document.createElement('style');
    style.textContent=`
      #assifitPremiumGate{position:fixed;inset:0;z-index:120000;background:#18344766;display:grid;place-items:center;padding:22px}
      #assifitPremiumGate[hidden]{display:none}
      #assifitPremiumGate .gate-card{width:min(390px,100%);background:#fff;border-radius:22px;padding:26px 22px;box-shadow:0 18px 60px #102b3a33;color:#263d4d;text-align:center}
      #assifitPremiumGate h2{font-size:21px;margin:0 0 12px}
      #assifitPremiumGate p{font-size:14px;line-height:1.65;color:#657d8b;margin:0 0 18px;word-break:keep-all}
      #assifitPremiumGate button{width:100%;border:0;border-radius:12px;background:#3c8fb6;color:#fff;padding:13px;font:700 15px inherit;margin-top:6px}
      #assifitPremiumGate button.secondary{background:#edf3f6;color:#405c69}
      html[data-asf-theme="dark"] #assifitPremiumGate .gate-card{background:#161618;color:#ECECEE;border:1px solid rgba(255,255,255,.1)}
      html[data-asf-theme="dark"] #assifitPremiumGate p{color:#A0A6B0}
      html[data-asf-theme="dark"] #assifitPremiumGate button{background:#F06292;color:#1A1114}
      html[data-asf-theme="dark"] #assifitPremiumGate button.secondary{background:#232326;color:#D6D9DE}
      .assifit-local-notice{margin:14px 0;padding:12px 16px;border:1px solid #f4d9e3;border-radius:14px;background:#fff5f8;color:#6f4f5c;font-size:clamp(12px,1.5vw,13px);line-height:1.55;word-break:keep-all}
      html[data-assifit-edition="general"] #asfCloud,html[data-assifit-edition="general"] #asfAuth{display:none!important}
    `;
    document.head.appendChild(style);
    gate=document.createElement('div');
    gate.id='assifitPremiumGate';gate.hidden=true;
    gate.innerHTML=`<div class="gate-card" role="dialog" aria-modal="true" aria-labelledby="assifitGateTitle">
      <h2 id="assifitGateTitle">프리미엄 기능 준비 중입니다</h2>
      <p id="assifitGateText">고객 관리·예약 관리·회원권·문자·서버 동기화 기능은 프리미엄에서 제공할 예정입니다.</p>
      <button type="button" id="assifitGateUpgrade">월 구독으로 업그레이드</button>
      <button type="button" class="secondary" id="assifitGateClose">닫기</button>
    </div>`;
    document.body.appendChild(gate);
    gate.querySelector('#assifitGateClose').onclick=()=>{gate.hidden=true;};
    gate.querySelector('#assifitGateUpgrade').onclick=()=>{
      gate.hidden=true;
      if(typeof window.assifitOpenTierSheet==='function')window.assifitOpenTierSheet();
      else if(typeof window.assifitPremiumGateOpen==='function')window.assifitPremiumGateOpen();
    };
    gate.addEventListener('click',e=>{if(e.target===gate)gate.hidden=true;});
    return gate;
  }

  function showGate(){
    const gate=ensureGate();
    const account=window.ASSIFIT_ACCOUNT;
    if(config.premium){
      gate.querySelector('#assifitGateTitle').textContent=config.premiumReady?'프리미엄 구독이 필요한 기능입니다':'프리미엄 기능 준비 중입니다';
      gate.querySelector('#assifitGateText').textContent=config.premiumReady
        ?'고객 관리·예약 관리·회원권·문자·서버 동기화는 월 구독에서 이용할 수 있습니다.'
        :'고객 관리·예약 관리·회원권·문자·서버 동기화 기능은 프리미엄에서 제공할 예정입니다.';
    }else if(!account){
      gate.querySelector('#assifitGateTitle').textContent='이용권을 확인하고 있어요';
      gate.querySelector('#assifitGateText').textContent='로그인과 이용권 확인이 끝난 뒤 다시 눌러 주세요.';
    }else if(account.expired){
      gate.querySelector('#assifitGateTitle').textContent='이용 기간이 끝났습니다';
      gate.querySelector('#assifitGateText').textContent=(account.tierLabel||'')+' 이용 기간이 끝나 내 예약을 열 수 없습니다. 월 구독으로 다시 시작하시면 예약·고객 관리를 바로 쓸 수 있어요.';
    }else{
      gate.querySelector('#assifitGateTitle').textContent='스탠다드 이상에서 쓸 수 있어요';
      gate.querySelector('#assifitGateText').textContent='내 예약과 설정 서랍(고객·예약·회원권·문자·매출)은 '+((account&&account.tierLabel)||'베이직')+'보다 높은 등급인 스탠다드·프리미엄·맥스에서 열립니다. 월 구독으로 업그레이드하시면 바로 사용할 수 있어요.';
    }
    gate.hidden=false;
  }

  function addLocalNotice(){
    if(document.querySelector('.assifit-local-notice'))return;
    const forms=document.querySelector('.forms');
    if(!forms)return;
    const notice=document.createElement('div');
    notice.className='assifit-local-notice';notice.style.cssText='display:block;box-sizing:border-box;width:calc(100% - 36px);margin:14px 18px;padding:11px 12px;background:#fceef3;border:1px solid #f0c8d6;border-radius:14px;color:#6f4f5c;font-size:clamp(10px,2.7vw,13px);line-height:1.55;letter-spacing:-0.3px;white-space:nowrap;word-break:keep-all;';
    notice.innerHTML='사진·고객·예약·작성한 서명 기록은 이 기기에만 저장됩니다.<br>베이직은 눈썹·입술 설정과 동의서 양식·조합만 최대 2대에서 공유합니다.';
    forms.appendChild(notice);
  }

  function load(src){
    return new Promise((resolve,reject)=>{
      const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=reject;document.head.appendChild(s);
    });
  }

  async function loadPremium(){
    /* 페이지에 이미 Firebase SDK와 server-sync-v2가 붙어 있으면 다시 불러오지 않는다(중복 초기화 방지). */
    const sdkReady=Boolean(window.firebase&&firebase.apps&&firebase.auth&&firebase.firestore&&firebase.functions);
    const scripts=[];
    if(!sdkReady)scripts.push(
      'https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js',
      'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js',
      'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js',
      'https://www.gstatic.com/firebasejs/10.14.1/firebase-functions-compat.js'
    );
    if(!window.assifitCloud)scripts.push('/hwajang-suri/H8/server-sync-v2.js?v=server10');
    for(const src of scripts)await load(src);
  }


  const FIREBASE_CONFIG={
    apiKey:'AIzaSyD-qWYZltsXn7gfuElWByJZr_0by6oeadQ',
    authDomain:'makeupsuri-auth-test-16e83.firebaseapp.com',
    projectId:'makeupsuri-auth-test-16e83',
    storageBucket:'makeupsuri-auth-test-16e83.firebasestorage.app',
    messagingSenderId:'181043915599',
    appId:'1:181043915599:web:51804e8066d2d73a1ab33a'
  };
  const PURCHASE_KEY='assifit.general.purchase.v1';
  function loadScript(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=reject;document.head.appendChild(s);});}
  function ensurePurchaseGate(){
    let gate=document.getElementById('assifitPurchaseGate');
    if(gate)return gate;
    const style=document.createElement('style');
    style.textContent=`
      #assifitPurchaseGate{position:fixed;inset:0;z-index:130000;background:#eef7fb;display:grid;place-items:center;padding:20px}
      #assifitPurchaseGate[hidden]{display:none}
      #assifitPurchaseGate .purchase-card{width:min(410px,100%);background:#fff;border:1px solid #d9e8ef;border-radius:24px;padding:24px;box-shadow:0 16px 50px #456a7a22}
      #assifitPurchaseGate h2{margin:0 0 10px;color:#294c5d;font-size:22px}
      #assifitPurchaseGate p{margin:0 0 16px;color:#6c8490;font-size:13px;line-height:1.6}
      #assifitPurchaseGate label{display:block;margin:10px 0;color:#4b6876;font-size:12px}
      #assifitPurchaseGate input{width:100%;box-sizing:border-box;padding:13px;border:1px solid #cbdde5;border-radius:12px;font-size:16px}
      #assifitPurchaseGate button{width:100%;margin-top:10px;border:0;border-radius:12px;padding:13px;background:#3e8eaf;color:#fff;font-weight:700}
      #assifitPurchaseGate button.secondary{background:#eef5f8;color:#4b6876}
      #assifitPurchaseGate .notice{min-height:22px;margin-top:10px;color:#b34d5b;font-size:12px;line-height:1.5}
    `;
    document.head.appendChild(style);
    gate=document.createElement('div');gate.id='assifitPurchaseGate';gate.hidden=true;
    gate.innerHTML=`<form class="purchase-card" id="assifitPurchaseForm">
      <h2>어시핏 이용 인증</h2>
      <p>구매 코드를 입력하면 이 기기에서 눈썹·입술·동의서 기능을 사용할 수 있습니다. 구매 코드 1개는 최대 2대의 기기에서 사용할 수 있어요.</p>
      <label>구매 코드<input id="assifitPurchaseCode" autocomplete="off" autocapitalize="characters" placeholder="예: ABC123-DEF456" required></label>
      <label id="assifitContactLabel" hidden>등록한 연락처<input id="assifitPurchaseContact" inputmode="tel" autocomplete="tel" placeholder="기기 변경 시 입력"></label>
      <p class="notice" id="assifitPurchaseNotice"></p>
      <button type="submit">이 기기에서 인증</button>
      <button type="button" class="secondary" id="assifitMoveDevice">새 휴대폰으로 기기 변경</button>
      <button type="button" class="secondary" id="assifitAdminLink">관리자 페이지</button>
    </form>`;
    document.body.appendChild(gate);
    return gate;
  }
  function deviceId(){
    let id=localStorage.getItem('assifit.general.deviceId');
    if(!id){id=(crypto.randomUUID?crypto.randomUUID():String(Date.now())+'-'+Math.random());localStorage.setItem('assifit.general.deviceId',id);}
    return id;
  }
  async function bootGeneralPurchase(){
    const gate=ensurePurchaseGate(), form=gate.querySelector('#assifitPurchaseForm'), notice=gate.querySelector('#assifitPurchaseNotice');
    const contactLabel=gate.querySelector('#assifitContactLabel'), contact=gate.querySelector('#assifitPurchaseContact');
    let moving=false;
    gate.querySelector('#assifitMoveDevice').onclick=()=>{moving=true;contactLabel.hidden=false;notice.textContent='등록한 연락처와 구매 코드를 입력해 주세요.';};
    gate.querySelector('#assifitAdminLink').onclick=()=>{location.href='/hwajang-suri/H8-general/admin.html';};
    form.onsubmit=async e=>{
      e.preventDefault();notice.textContent='인증 중입니다…';
      try{
        if(!firebase.apps.length)firebase.initializeApp(FIREBASE_CONFIG);
        const call=firebase.app().functions('asia-northeast3').httpsCallable('redeemAssifitPurchaseCode');
        const result=await call({code:gate.querySelector('#assifitPurchaseCode').value,contact:contact.value,deviceId:deviceId(),moveDevice:moving});
        localStorage.setItem(PURCHASE_KEY,JSON.stringify({code:gate.querySelector('#assifitPurchaseCode').value.trim().toUpperCase(),status:result.data.status,verifiedAt:Date.now()}));
        gate.hidden=true;document.documentElement.dataset.assifitPurchase='verified';window.assifitBasicShared?.load?.();
      }catch(err){notice.textContent=err?.message||'인증에 실패했습니다. 구매 코드와 연락처를 확인해 주세요.';}
    };
    gate.hidden=false;
    try{
      const saved=JSON.parse(localStorage.getItem(PURCHASE_KEY)||'null');
      if(saved?.code){
        if(!firebase.apps.length)firebase.initializeApp(FIREBASE_CONFIG);
        const call=firebase.app().functions('asia-northeast3').httpsCallable('redeemAssifitPurchaseCode');
        await call({code:saved.code,deviceId:deviceId(),moveDevice:false});
        gate.hidden=true;document.documentElement.dataset.assifitPurchase='verified';
      }
    }catch(_){localStorage.removeItem(PURCHASE_KEY);}
  }

  async function boot(){
    document.documentElement.dataset.assifitEdition=config.premium?'premium':'general';
    if(!config.premium){
      addLocalNotice();
      const sdk=Boolean(window.firebase&&firebase.apps&&firebase.auth&&firebase.functions)?Promise.resolve():loadScript('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js').then(()=>loadScript('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js')).then(()=>loadScript('https://www.gstatic.com/firebasejs/10.14.1/firebase-functions-compat.js'));
      sdk.then(()=>loadScript('/hwajang-suri/H8/basic-account-auth.js?v=account19')).then(()=>loadScript('/hwajang-suri/H8/basic-shared-sync.js?v=basic4')).then(()=>loadScript('/hwajang-suri/H8/operator-console.js?v=op4')).then(()=>window.bootBasicAccountAuth?.()).catch(e=>console.error('구매 코드 인증 모듈 로드 실패',e));
      document.addEventListener('click',e=>{
        const target=e.target.closest?.(premiumSelectors);
        if(!target)return;
        if(bookingAllowed()===true)return;
        e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();showGate();
      },true);
      window.assifitPremiumGate=showGate;
      window.assifitBookingAllowed=bookingAllowed;
      return;
    }
    loadPremium().catch(e=>console.error('프리미엄 모듈 로드 실패',e));
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
