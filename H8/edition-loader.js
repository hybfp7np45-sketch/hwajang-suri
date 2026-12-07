/* ASSIFIT edition gate
 * One codebase: general web stays local-only; premium loads Firebase sync.
 */
(function(){
  'use strict';
  const config=window.ASSIFIT_CONFIG||{premium:false,premiumReady:false,mode:'general-web'};
  const premiumSelectors=[
    '#myReservations','#hhSchedule',
    '#bkTab-schedule','#bkTab-message','#bkTab-customer','#bkTab-passes','#bkTab-sales','#bkTab-settings',
    '#bkAdd','#bkPaste','#bkPendingRecords'
  ].join(',');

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
      #assifitPremiumGate button{width:100%;border:0;border-radius:12px;background:#3c8fb6;color:#fff;padding:13px;font:700 15px inherit}
      .assifit-local-notice{margin:4px 18px 22px;padding:13px 15px;border:1px solid #d8e8f0;border-radius:14px;background:#f5fafc;color:#657d8b;font-size:11px;line-height:1.55;word-break:keep-all}
      html[data-assifit-edition="general"] #asfCloud,html[data-assifit-edition="general"] #asfAuth{display:none!important}
    `;
    document.head.appendChild(style);
    gate=document.createElement('div');
    gate.id='assifitPremiumGate';gate.hidden=true;
    gate.innerHTML=`<div class="gate-card" role="dialog" aria-modal="true" aria-labelledby="assifitGateTitle">
      <h2 id="assifitGateTitle">프리미엄 기능 준비 중입니다</h2>
      <p id="assifitGateText">고객 관리·예약 관리·회원권·문자·서버 동기화 기능은 프리미엄에서 제공할 예정입니다.</p>
      <button type="button" id="assifitGateClose">확인</button>
    </div>`;
    document.body.appendChild(gate);
    gate.querySelector('#assifitGateClose').onclick=()=>{gate.hidden=true;};
    gate.addEventListener('click',e=>{if(e.target===gate)gate.hidden=true;});
    return gate;
  }

  function showGate(){
    const gate=ensureGate();
    gate.querySelector('#assifitGateTitle').textContent=config.premiumReady?'프리미엄 구독이 필요한 기능입니다':'프리미엄 기능 준비 중입니다';
    gate.querySelector('#assifitGateText').textContent=config.premiumReady
      ?'고객 관리·예약 관리·회원권·문자·서버 동기화는 월 3,300원 프리미엄 구독에서 이용할 수 있습니다.'
      :'고객 관리·예약 관리·회원권·문자·서버 동기화 기능은 프리미엄에서 제공할 예정입니다.';
    gate.hidden=false;
  }

  function addLocalNotice(){
    if(document.querySelector('.assifit-local-notice'))return;
    const forms=document.querySelector('.forms');
    if(!forms)return;
    const notice=document.createElement('div');
    notice.className='assifit-local-notice';
    notice.textContent='일반 웹 버전의 자료는 현재 기기 브라우저에만 저장됩니다. Safari 방문 기록·웹사이트 데이터를 삭제하거나 다른 기기에서 열면 자료가 보이지 않습니다.';
    forms.appendChild(notice);
  }

  function load(src){
    return new Promise((resolve,reject)=>{
      const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=reject;document.head.appendChild(s);
    });
  }

  async function loadPremium(){
    const scripts=[
      'https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js',
      'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js',
      'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js',
      'https://www.gstatic.com/firebasejs/10.14.1/firebase-functions-compat.js',
      '/hwajang-suri/H8/server-sync-v2.js?v=server4'
    ];
    for(const src of scripts)await load(src);
  }

  function boot(){
    document.documentElement.dataset.assifitEdition=config.premium?'premium':'general';
    if(!config.premium){
      addLocalNotice();
      const shell=document.querySelector('.booking-shell');if(shell)shell.hidden=true;
      document.addEventListener('click',e=>{
        const target=e.target.closest?.(premiumSelectors);
        if(!target)return;
        e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();showGate();
      },true);
      window.assifitPremiumGate=showGate;
      return;
    }
    loadPremium().catch(e=>console.error('프리미엄 모듈 로드 실패',e));
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();