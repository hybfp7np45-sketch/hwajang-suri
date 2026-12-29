(function(){
'use strict';
const koErr=(err,fallback='잠시 후 다시 시도해 주세요.')=>{const c=String(err?.code||'').toLowerCase();const m={'auth/email-already-in-use':'이미 가입된 이메일입니다.','auth/invalid-email':'이메일 형식을 확인해 주세요.','auth/weak-password':'비밀번호는 6자 이상으로 입력해 주세요.','auth/user-not-found':'이메일 또는 비밀번호가 맞지 않습니다.','auth/wrong-password':'이메일 또는 비밀번호가 맞지 않습니다.','auth/invalid-credential':'이메일 또는 비밀번호가 맞지 않습니다.','auth/too-many-requests':'요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.','auth/popup-closed-by-user':'Google 로그인이 취소되었습니다.','functions/internal':'잠시 후 다시 시도해 주세요.','functions/failed-precondition':err?.message||'처리할 수 없는 요청입니다.','functions/unavailable':'연결이 원활하지 않습니다. 잠시 후 다시 시도해 주세요.'};return m[c]||(err?.message||fallback);};
const CFG={apiKey:'AIzaSyD-qWYZltsXn7gfuElWByJZr_0by6oeadQ',authDomain:'makeupsuri-auth-test-16e83.firebaseapp.com',projectId:'makeupsuri-auth-test-16e83',storageBucket:'makeupsuri-auth-test-16e83.firebasestorage.app',messagingSenderId:'181043915599',appId:'1:181043915599:web:51804e8066d2d73a1ab33a'};
const call=n=>firebase.app().functions('asia-northeast3').httpsCallable(n);
const PRICE={list:250000,open:110000,discount:11000,referral:99000};
const PENDING_PAY_KEY='assifit.pendingPayment.v1';
const won=n=>Number(n||0).toLocaleString('ko-KR');
const waitMs=ms=>new Promise(r=>setTimeout(r,ms));
/* Paddle 결제창은 승인 도메인(assifit.com/pay)에서 열고, 복귀 주소는 라이트(B1-1)=b1 / 다크(dark-1)=d1 로 알려 준다. */
const returnTarget=()=>{try{if(location.pathname.includes('/dark-1'))return 'd1';if(document.documentElement.dataset.asfTheme==='dark')return 'd1';}catch(_){}return 'b1';};
const ORDER_ID_RE=/^[A-Za-z0-9_-]{6,40}$/;
const pendingInfo=()=>{try{return JSON.parse(localStorage.getItem(PENDING_PAY_KEY)||'null');}catch(_){return null;}};
const clearPending=()=>{try{localStorage.removeItem(PENDING_PAY_KEY);}catch(_){}};
const returnInfo=()=>{const sp=new URLSearchParams(location.search);return {paid:sp.get('paid')==='1',o:sp.get('o')||'',txn:sp.get('txn')||''};};
const clearReturnParams=()=>{try{const sp=new URLSearchParams(location.search);if(!sp.has('paid')&&!sp.has('o')&&!sp.has('txn'))return;['paid','o','txn'].forEach(k=>sp.delete(k));const qs=sp.toString();history.replaceState(null,'',location.pathname+(qs?'?'+qs:'')+location.hash);}catch(_){}};

const REFERRAL_STYLE=`
/* 세로가 짧은 화면(가로모드·작은 창)에서도 결제 버튼까지 스크롤되게 */
#asfAuth{overflow-y:auto;-webkit-overflow-scrolling:touch}
@media (max-height:820px){#asfAuth{align-items:start;padding-top:16px;padding-bottom:24px}}
#asfReferralBtn{flex:none;margin-left:2px;background:#fff;border:1px solid #d7e2e7;border-radius:999px;padding:5px 9px;font:600 10px/1.2 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",sans-serif;color:#54707d;white-space:nowrap;cursor:pointer}
#asfReferralBtn:active{background:#eef5f8}
#entitlementBox .asf-price-card{border:1px solid #dbe9f0;border-radius:16px;background:#f7fbfd;padding:14px;margin:12px 0}
#entitlementBox .asf-price-title{margin:0 0 6px;font-size:13px;color:#4b6876;font-weight:700}
#entitlementBox .asf-price-line{margin:0 0 10px;font-size:20px;font-weight:800;color:#2d5468}
#entitlementBox .asf-price-line s{font-size:12px;font-weight:500;color:#93a9b6;margin-right:6px}
#entitlementBox .asf-off{display:inline-block;font-size:10px;font-weight:700;color:#c46b84;background:#fdf2f5;border:1px solid #f4d8e0;border-radius:999px;padding:2px 6px;margin-left:4px;vertical-align:2px}
#entitlementBox .asf-referral-row{display:flex;gap:6px;align-items:center}
#entitlementBox .asf-referral-row input{flex:1;min-width:0;margin:0;text-transform:uppercase}
#entitlementBox .asf-referral-row button{flex:0 0 auto;width:auto;margin:0;padding:11px 14px}
#entitlementBox .asf-referral-msg{min-height:16px;margin:6px 0 0;font-size:11px;line-height:1.4;color:#5b7480}
#entitlementBox .asf-referral-msg.ok{color:#2f7d5b}
#entitlementBox .asf-referral-msg.bad{color:#b34d5b}
#entitlementBox .asf-phone{margin:8px 0 0;box-sizing:border-box;width:100%;padding:11px 12px;border:1px solid #d3e2e9;border-radius:12px;font-size:14px;background:#fff}
#entitlementBox #payBtn{margin-top:8px;width:100%}
#entitlementBox .asf-pay-note{margin:8px 0 0;font-size:11px;color:#8aa0ae;line-height:1.45}
#entitlementBox .asf-gift-row{display:flex;gap:6px;align-items:center;margin-top:12px;border-top:1px dashed #e2edf2;padding-top:12px}
#entitlementBox .asf-gift-row input{flex:1;min-width:0;margin:0}
#entitlementBox .asf-gift-row button{flex:0 0 auto;width:auto;margin:0;background:#edf3f6;color:#405c69;padding:11px 12px}
#asfReferralModal{position:fixed;inset:0;z-index:100001;background:rgba(24,52,71,.42);display:flex;align-items:flex-end;justify-content:center;padding:0}
#asfReferralModal[hidden]{display:none}
@media (min-width:560px){#asfReferralModal{align-items:center;padding:22px}}
#asfReferralModal .rf-card{width:100%;max-width:430px;max-height:88dvh;overflow:auto;background:#fff;border-radius:20px 20px 0 0;padding:18px 18px 22px;box-shadow:0 -8px 40px #1b35452e;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",sans-serif;color:#2b4b5c}
@media (min-width:560px){#asfReferralModal .rf-card{border-radius:20px;max-height:86dvh}}
#asfReferralModal header{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}
#asfReferralModal h2{margin:0;font-size:17px;font-weight:800}
#asfReferralModal .rf-close{border:0;background:#f0f6f9;color:#5b7480;width:28px;height:28px;border-radius:999px;font-size:16px;line-height:1;cursor:pointer}
#asfReferralModal .rf-code{display:flex;align-items:center;justify-content:space-between;gap:8px;background:#eef7fb;border:1px solid #d5e8f1;border-radius:14px;padding:12px 14px;margin-bottom:10px}
#asfReferralModal .rf-code strong{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:20px;letter-spacing:1px;color:#28607a}
#asfReferralModal .rf-code button{border:0;border-radius:10px;background:#3e8eaf;color:#fff;font-weight:700;padding:8px 11px;font-size:12px;cursor:pointer}
#asfReferralModal .rf-sub{font-size:11.5px;color:#7d949f;margin:0 0 10px;line-height:1.6;word-break:keep-all}
#asfReferralModal .rf-stats{display:flex;gap:6px;margin:0 0 12px}
#asfReferralModal .rf-stat{flex:1;background:#f7fafb;border:1px solid #e6eff3;border-radius:12px;padding:9px 8px;text-align:center}
#asfReferralModal .rf-stat span{display:block;font-size:10px;color:#7d949f;margin-bottom:3px}
#asfReferralModal .rf-stat b{font-size:13px;color:#2d5468}
#asfReferralModal .rf-account{border:1px solid #e6eff3;border-radius:14px;padding:11px 12px;margin:0 0 12px;background:#fbfdfe}
#asfReferralModal .rf-account h3{margin:0 0 8px;font-size:12px;color:#4b6876}
#asfReferralModal .rf-account .rf-row{display:flex;gap:6px;margin-bottom:6px}
#asfReferralModal .rf-account input{flex:1;min-width:0;box-sizing:border-box;margin:0;padding:9px 10px;border:1px solid #d3e2e9;border-radius:10px;font-size:13px}
#asfReferralModal .rf-account button{width:100%;border:0;border-radius:10px;background:#3e8eaf;color:#fff;font-weight:700;padding:10px;font-size:13px;cursor:pointer}
#asfReferralModal .rf-list{list-style:none;margin:0;padding:0}
#asfReferralModal .rf-list li{display:flex;justify-content:space-between;gap:8px;padding:9px 0;border-bottom:1px solid #eff4f6;font-size:12px;color:#4b6876}
#asfReferralModal .rf-list li b{color:#2d5468;font-weight:700;white-space:nowrap}
#asfReferralModal .rf-list li small{display:block;color:#93a9b6;font-size:10.5px;margin-top:2px}
#asfReferralModal .rf-empty{font-size:12px;color:#93a9b6;padding:10px 0}
#asfReferralModal .rf-msg{min-height:16px;font-size:11px;color:#b34d5b;margin:6px 0 0}
`;

function injectStyle(){
  if(document.getElementById('asfReferralStyle'))return;
  const style=document.createElement('style');style.id='asfReferralStyle';style.textContent=REFERRAL_STYLE;document.head.appendChild(style);
}

const TIER_STYLE=`
.assifit-edition-badge,main.app>header>span.edition-badge{cursor:pointer}
main.app>header>span.edition-badge.is-operator{background:rgba(62,142,175,.14)!important;border:1px solid rgba(62,142,175,.45)!important;color:#2f7fa3!important}
main.app>header>span.edition-badge.is-monthly{background:rgba(124,179,66,.14)!important;border:1px solid rgba(124,179,66,.45)!important;color:#5f8f36!important}
main.app>header>span.edition-badge.is-expired{background:rgba(196,107,132,.12)!important;border:1px solid rgba(196,107,132,.4)!important;color:#b3576f!important}
html[data-asf-theme="dark"] main.app>header>span.edition-badge.is-operator{background:rgba(127,196,224,.12)!important;border-color:rgba(127,196,224,.5)!important;color:#7FC4E0!important}
html[data-asf-theme="dark"] main.app>header>span.edition-badge.is-monthly{background:rgba(160,214,120,.12)!important;border-color:rgba(160,214,120,.45)!important;color:#A6D67C!important}
html[data-asf-theme="dark"] main.app>header>span.edition-badge.is-expired{background:rgba(240,98,146,.12)!important;border-color:rgba(240,98,146,.4)!important;color:#F06292!important}
#asfTierSheet{position:fixed;inset:0;z-index:100002;background:rgba(24,52,71,.42);display:flex;align-items:flex-end;justify-content:center;padding:0}
#asfTierSheet[hidden]{display:none}
@media (min-width:560px){#asfTierSheet{align-items:center;padding:22px}}
#asfTierSheet .ts-card{width:100%;max-width:440px;max-height:88dvh;overflow:auto;background:#fff;border-radius:20px 20px 0 0;padding:18px 18px 22px;box-shadow:0 -8px 40px #1b35452e;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",sans-serif;color:#2b4b5c}
@media (min-width:560px){#asfTierSheet .ts-card{border-radius:20px}}
#asfTierSheet header{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}
#asfTierSheet h2{margin:0;font-size:17px;font-weight:800}
#asfTierSheet .ts-close{border:0;background:#f0f6f9;color:#5b7480;width:28px;height:28px;border-radius:999px;font-size:16px;line-height:1;cursor:pointer}
#asfTierSheet .ts-current{background:#f6fbfd;border:1px solid #dcebf2;border-radius:16px;padding:14px;margin:6px 0 12px}
#asfTierSheet .ts-current b{font-size:15px;color:#2d5468}
#asfTierSheet .ts-lines{margin:8px 0 0;padding:0;list-style:none;font-size:12.5px;color:#5b7480}
#asfTierSheet .ts-lines li{display:flex;justify-content:space-between;gap:10px;padding:3px 0}
#asfTierSheet .ts-lines b{color:#2d5468;font-weight:700}
#asfTierSheet .ts-days{color:#5f8f36;font-weight:800}
#asfTierSheet .ts-days.bad{color:#b3576f}
#asfTierSheet h3{font-size:13px;margin:14px 0 6px;color:#4b6876}
#asfTierSheet .ts-plan{display:flex;align-items:center;justify-content:space-between;gap:8px;border:1px solid #e6eff3;border-radius:14px;padding:11px 12px;margin:6px 0}
#asfTierSheet .ts-plan div{min-width:0}
#asfTierSheet .ts-plan b{display:block;font-size:13.5px;color:#2d5468}
#asfTierSheet .ts-plan small{display:block;font-size:11px;color:#7d949f;margin-top:2px}
#asfTierSheet .ts-plan button{flex:none;border:0;border-radius:10px;background:#3e8eaf;color:#fff;font:700 12px inherit;padding:9px 11px;cursor:pointer;white-space:nowrap}
#asfTierSheet .ts-plan button[disabled]{background:#eef4f7;color:#9ab0bc;cursor:default}
#asfTierSheet .ts-msg{min-height:16px;margin:8px 0 0;font-size:11.5px;color:#b34d5b}
#asfTierSheet .ts-note{margin:10px 0 0;font-size:11px;line-height:1.5;color:#8aa0ae}
html[data-asf-theme="dark"] #asfTierSheet .ts-card{background:#161618;color:#ECECEE}
html[data-asf-theme="dark"] #asfTierSheet h2,html[data-asf-theme="dark"] #asfTierSheet h3{color:#ECECEE}
html[data-asf-theme="dark"] #asfTierSheet .ts-close{background:#232326;color:#C9CDD4}
html[data-asf-theme="dark"] #asfTierSheet .ts-current{background:#1C1C1F;border-color:rgba(255,255,255,.1)}
html[data-asf-theme="dark"] #asfTierSheet .ts-current b,html[data-asf-theme="dark"] #asfTierSheet .ts-lines b{color:#E6E8EC}
html[data-asf-theme="dark"] #asfTierSheet .ts-lines{color:#A0A6B0}
html[data-asf-theme="dark"] #asfTierSheet .ts-plan{background:#1A1A1D;border-color:rgba(255,255,255,.09)}
html[data-asf-theme="dark"] #asfTierSheet .ts-plan b{color:#ECECEE}
html[data-asf-theme="dark"] #asfTierSheet .ts-plan button{background:#F06292;color:#1A1114}
html[data-asf-theme="dark"] #asfTierSheet .ts-plan button[disabled]{background:#232326;color:#6E747D}
html[data-asf-theme="dark"] #asfTierSheet .ts-days{color:#A6D67C}
`;
function injectTierStyle(){
  if(document.getElementById('asfTierStyle'))return;
  const style=document.createElement('style');style.id='asfTierStyle';style.textContent=TIER_STYLE;document.head.appendChild(style);
}

function boot(){
 const root=document.getElementById('asfAuth');if(!root)return;root.hidden=true;
 injectStyle();injectTierStyle();
 const box=root.querySelector('.box');
 box.innerHTML='<h2>어시핏 로그인</h2><div class="auth-tabs" style="display:flex;gap:8px;margin-bottom:10px"><button type="button" data-mode="login" style="flex:1;background:#3c8fb6;color:#fff">로그인</button><button type="button" data-mode="signup" style="flex:1;background:#edf5f9;color:#263d4d">회원가입</button></div><label id="authNameWrap" hidden><input id="asfName" placeholder="이름" autocomplete="name"></label><div class="email-row" style="display:flex;gap:8px;align-items:center"><input id="asfEmail" type="email" placeholder="이메일" autocomplete="username" required style="flex:1;min-width:0;margin:0"><button type="button" class="secondary" id="emailCheck" hidden style="flex:0 0 auto;width:auto;white-space:nowrap;margin:0">중복 확인</button></div><input id="asfPassword" type="password" placeholder="어시핏 비밀번호 (6자 이상)" minlength="6" autocomplete="new-password" required><input id="asfPasswordConfirm" type="password" placeholder="비밀번호 확인" minlength="6" autocomplete="new-password" hidden><p id="asfAuthMsg"></p><div class="row"><button type="submit" id="authSubmit" style="background:#3c8fb6;color:#fff">로그인</button><button type="button" class="secondary" id="authReset">비밀번호 재설정</button></div><button type="button" id="googleLogin" style="width:100%;margin-top:10px;background:#fff;color:#3c8fb6;border:1px solid #c9dbe3">Google로 로그인하기</button><div id="verifyBox" hidden><p id="verifyMsg">회원가입 시 보낸 인증 메일이 아직 확인되지 않았습니다. 메일함에서 인증 링크를 누른 뒤 아래 <b>인증 완료 확인</b> 버튼을 눌러 주세요.</p><button type="button" id="verifyCheck">인증 완료 확인</button><button type="button" class="secondary" id="verifyResend">인증 메일 재발송</button><button type="button" class="secondary" id="verifyOther">다른 계정으로 로그인</button></div><div id="entitlementBox" hidden><p style="margin:0 0 4px">베이직 이용권이 아직 없습니다.</p><div class="asf-price-card"><p class="asf-price-title">어시핏 베이직 이용권<span class="asf-off">오픈 1개월 한정 56% 할인</span></p><p class="asf-price-line"><s>'+won(PRICE.list)+'원</s><span id="payPrice">'+won(PRICE.open)+'원</span></p><div class="asf-referral-row"><input id="referralCode" placeholder="초대코드 (선택)" autocapitalize="characters" autocomplete="off" spellcheck="false"><button type="button" id="referralApply" style="background:#edf3f6;color:#405c69">적용</button></div><p class="asf-referral-msg" id="referralMsg"></p><input id="payName" autocomplete="name" placeholder="이름 (구매자명)" class="asf-phone"><input id="payPhone" inputmode="tel" autocomplete="tel" placeholder="휴대폰 번호 (결제에 필요)" class="asf-phone"><button type="button" id="payBtn" style="background:#3c8fb6;color:#fff">결제하기 ('+won(PRICE.open)+'원)</button><p class="asf-pay-note">결제는 Paddle 보안 결제창(assifit.com)에서 진행돼요. 결제가 끝나면 바로 이용권이 켜지고, 같은 계정으로 2대까지 쓸 수 있어요.</p></div><div class="asf-gift-row"><input id="giftCode" placeholder="선물코드가 있으신가요?" autocapitalize="characters" autocomplete="off"><button type="button" id="giftSubmit">등록</button></div></div>';
 const q=id=>root.querySelector(id),msg=q('#asfAuthMsg'),nameWrap=q('#authNameWrap'),email=q('#asfEmail'),password=q('#asfPassword'),confirm=q('#asfPasswordConfirm'),submit=q('#authSubmit'),reset=q('#authReset'),check=q('#emailCheck'),verify=q('#verifyBox');let mode='login',emailChecked=false,signingUp=false;
 let appliedReferral={code:'',amount:PRICE.open};
 const ensure=()=>{if(!firebase.apps.length)firebase.initializeApp(CFG);const a=firebase.auth();if(a.languageCode!=='ko')a.languageCode='ko';return a;};
 const setMode=m=>{mode=m;nameWrap.hidden=m!=='signup';check.hidden=m!=='signup';confirm.hidden=m!=='signup';reset.hidden=m==='signup';submit.disabled=false;q('#entitlementBox').hidden=true;verify.hidden=true;verify.dataset.sent='';msg.textContent='';emailChecked=false;submit.textContent=m==='signup'?'회원가입':'로그인';q('[data-mode="login"]').style.cssText=m==='login'?'flex:1;background:#3c8fb6;color:#fff':'flex:1;background:#edf5f9;color:#263d4d';q('[data-mode="signup"]').style.cssText=m==='signup'?'flex:1;background:#3c8fb6;color:#fff':'flex:1;background:#edf5f9;color:#263d4d';q('#googleLogin').textContent=m==='signup'?'Google로 회원가입하기':'Google로 로그인하기';};
 q('[data-mode="login"]').onclick=()=>setMode('login');q('[data-mode="signup"]').onclick=()=>setMode('signup');email.oninput=()=>{emailChecked=false;};
 check.onclick=async()=>{const v=email.value.trim().toLowerCase();if(!v||!v.includes('@')){msg.textContent='이메일을 입력해 주세요.';return;}msg.textContent='확인 중입니다…';try{const r=await call('checkAssifitEmailAvailable')({email:v});emailChecked=r.data?.available===true;msg.textContent=emailChecked?'사용 가능한 이메일입니다':'이미 가입된 이메일입니다';}catch(e){msg.textContent=koErr(e,'이메일 확인에 실패했습니다.');}};
 const entitlement=async()=>{const r=await call('getAssifitBasicEntitlement')();return r.data||{};};
 const getAccountInfo=async()=>{const r=await call('getAssifitAccountInfo')();return r.data||{};};
 const applyAccount=info=>{window.ASSIFIT_ACCOUNT=info||null;syncBadge(info);try{document.dispatchEvent(new CustomEvent('assifit:account',{detail:info}));}catch(_){}};

 /* ---------- 등급 배지 · 내 이용권 정보 · 월 구독 업그레이드 ---------- */
 const TIER_ORDER={basic:1,standard:2,premium:3,max:4};
 const tierRank=t=>(TIER_ORDER[String(t||'basic').toLowerCase()]||1);
 function syncBadge(info){
  const badge=document.querySelector('main.app>header .edition-badge')||document.querySelector('.edition-badge');
  if(!badge)return;
  const tier=String((info&&info.tier)||'basic');
  badge.textContent=info&&info.isOperator?'운영자':((info&&info.tierLabel)||'베이직');
  badge.dataset.tier=tier;
  badge.classList.toggle('is-operator',Boolean(info&&info.isOperator));
  badge.classList.toggle('is-monthly',Boolean(info&&info.monthly&&!info.expired));
  badge.classList.toggle('is-expired',Boolean(info&&info.expired));
  badge.style.cursor='pointer';
  badge.setAttribute('role','button');
  badge.setAttribute('tabindex','0');
  badge.setAttribute('aria-label','내 이용권 정보');
  if(badge.dataset.tierBound!=='1'){
   badge.dataset.tierBound='1';
   badge.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();openTierSheet();});
   badge.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openTierSheet();}});
  }
 }
 function ensureTierSheet(){
  let m=document.getElementById('asfTierSheet');
  if(m)return m;
  m=document.createElement('div');m.id='asfTierSheet';m.hidden=true;
  m.innerHTML='<div class="ts-card" role="dialog" aria-modal="true" aria-labelledby="tsTitle"><header><h2 id="tsTitle">내 이용권</h2><button type="button" class="ts-close" aria-label="닫기">×</button></header><div id="tsBody"></div></div>';
  document.body.appendChild(m);
  m.querySelector('.ts-close').onclick=()=>{m.hidden=true;};
  m.addEventListener('click',e=>{if(e.target===m)m.hidden=true;});
  return m;
 }
 async function openTierSheet(){
  const m=ensureTierSheet();m.hidden=false;
  const body=m.querySelector('#tsBody');body.innerHTML='<p class="ts-note">불러오는 중입니다…</p>';
  let info=window.ASSIFIT_ACCOUNT||null;
  try{if(ensure().currentUser){info=await getAccountInfo();applyAccount(info);}}catch(_){}
  renderTierBody(body,info);
 }
 window.assifitOpenTierSheet=openTierSheet;
 const escHtml=s=>String(s==null?'':s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
 function renderTierBody(body,info){
  if(!info||!ensure().currentUser){body.innerHTML='<p class="ts-note">로그인 후 이용권을 확인할 수 있습니다.</p>';return;}
  if(info.isOperator){
   body.innerHTML='<div class="ts-current"><b>운영자 계정</b><ul class="ts-lines"><li><span>계정</span><b>'+escHtml(info.email||'')+'</b></li><li><span>등급</span><b>운영자</b></li></ul></div><p class="ts-note">어시핏 홈·눈썹·입술·내 예약(설정 서랍)까지 모든 기능을 잠금 없이 사용할 수 있습니다.<br>회원·선물코드 관리는 헤더의 <b>초대</b>를 눌러 여는 운영자 서랍에서 합니다.</p>';
   return;
  }
  const lines=[];
  lines.push(['계정',escHtml(info.email||'')]);
  if(info.monthly){
   lines.push(['구매일(시작일)',escHtml(info.startedAt||'-')]);
   lines.push(['만료일',info.lifetime?'평생':escHtml(info.expiresAt||'-')]);
   const dayText=info.lifetime?'평생':(info.expired?'만료':'D-'+info.daysLeft+'일');
   lines.push(['남은 기간','<span class="ts-days'+(info.expired?' bad':'')+'">'+dayText+'</span>']);
  }else{
   lines.push(['구매일',escHtml(info.startedAt||'-')]);
   lines.push(['이용 기간','기간 제한 없음']);
  }
  body.innerHTML='<div class="ts-current"><b>'+escHtml(info.tierLabel||'베이직')+' 이용권</b><ul class="ts-lines">'+lines.map(([k,v])=>'<li><span>'+k+'</span><b>'+v+'</b></li>').join('')+'</ul></div>'
   +'<h3>월 구독 이용권</h3><div id="tsPlans"><p class="ts-note">가격을 불러오는 중입니다…</p></div><p class="ts-msg" id="tsMsg"></p><p class="ts-note">쿠폰으로 받은 등급보다 높은 등급을 쓰고 싶을 때 월 구독으로 올릴 수 있습니다.</p>';
  loadTierPlans(body.querySelector('#tsPlans'),info).catch(()=>{const el=body.querySelector('#tsPlans');if(el)el.innerHTML='<p class="ts-note">월 구독 가격을 불러오지 못했습니다.</p>';});
 }
 async function loadTierPlans(host,info){
  if(!host)return;
  const r=await call('getAssifitPlans')();
  const plans=(r.data&&r.data.plans)||[];
  host.innerHTML=plans.map(p=>{
   const rank=tierRank(p.tier),mine=tierRank(info.tier);
   const current=rank===mine&&!info.expired;
   const lower=rank<mine;
   const upcoming=!p.available&&p.comingSoon;
   const label=current?'현재 등급':(lower?'낮은 등급':(p.available?(info.expired?'다시 시작':'올리기'):(upcoming?'오픈 예정':'준비 중')));
   const disabled=current||lower||!p.available;
   const priceText=p.available?won(p.price)+'원 / 월':(upcoming&&p.price>0?won(p.price)+'원 / 월 · 오픈 예정':'가격 준비 중');
   const note=p.note?'<small style="display:block;margin-top:2px;line-height:1.4">'+escHtml(p.note)+'</small>':'';
   return '<div class="ts-plan"><div><b>'+escHtml(p.label)+' 월 구독</b><small>'+priceText+'</small>'+note+'</div><button type="button" data-plan="'+escHtml(p.tier)+'" '+(disabled?'disabled':'')+'>'+label+'</button></div>';
  }).join('')||'<p class="ts-note">월 구독 상품이 아직 없습니다.</p>';
  host.querySelectorAll('[data-plan]').forEach(btn=>{
   if(btn.disabled)return;
   btn.addEventListener('click',()=>{
    const msg=document.getElementById('tsMsg');
    startTierPayment(btn.dataset.plan,msg,btn);
   });
  });
 }
 const TIER_PENDING='assifit.pendingTierPayment.v1';
 const tierPendingInfo=()=>{try{return JSON.parse(localStorage.getItem(TIER_PENDING)||'null');}catch(_){return null;}};
 const clearTierPending=()=>{try{localStorage.removeItem(TIER_PENDING);}catch(_){}};
 async function startTierPayment(tier,msgEl,btn){
  if(btn&&btn.disabled)return;
  const say=t=>{if(msgEl){msgEl.style.color='#b34d5b';msgEl.textContent=t||'';}};
  say('');
  if(btn)btn.disabled=true;
  try{
   say('결제창을 준비하고 있습니다…');
   const user=ensure().currentUser||{};
   const prep=await call('prepareAssifitTierPayment')({tier,buyerName:user.displayName||'',returnTo:returnTarget()});
   const d=prep.data||{};
   if(!d.checkoutUrl)throw new Error('결제 주소를 받지 못했습니다. 잠시 후 다시 시도해 주세요.');
   try{localStorage.setItem(TIER_PENDING,JSON.stringify({uid:user.uid||'',paymentId:d.paymentId,tier,createdAt:Date.now()}));}catch(_){}
   say('Paddle 결제창으로 이동합니다…');
   location.href=d.checkoutUrl;
  }catch(e){
   say(e?.message||koErr(e,'월 구독 결제를 시작하지 못했습니다.'));
   if(btn)btn.disabled=false;
  }
 }
 async function resumeTierPayment(user,ret){
  const pending=tierPendingInfo();
  const o=(ret&&ret.o)||'';
  const pendingPay=pendingInfo();
  const useReturnOrder=ORDER_ID_RE.test(o)&&!(pendingPay&&pendingPay.paymentId===o)&&!pending;
  const paymentId=(pending&&pending.paymentId)||(useReturnOrder?o:'');
  if(!paymentId)return false;
  if(pending&&user&&pending.uid&&pending.uid!==user.uid){clearTierPending();return false;}
  if(pending&&o&&o!==paymentId&&ret&&(ret.paid||ret.txn))return false;
  const txn=(ret&&ret.o===paymentId&&ret.txn)||(pending&&pending.txn)||'';
  const isReturn=Boolean(txn)||Boolean(ret&&ret.paid&&o===paymentId);
  const attempts=isReturn?6:1;
  for(let i=0;i<attempts;i++){
   try{
    const args={paymentId};
    if(txn&&i===0)args.transactionId=txn;
    const r=await call('completeAssifitTierPayment')(args);
    const d=r.data||{};
    if(d.active===true){clearTierPending();applyAccount(d);return true;}
    if(d.legacy===true){clearTierPending();return false;}
    if(d.pending===true){if(i<attempts-1){await waitMs(2000);continue;}return false;}
    return false;
   }catch(e){
    const c=String(e?.code||'').toLowerCase();
    if(c==='functions/not-found'){clearTierPending();return false;}
    if(c==='functions/failed-precondition'||c==='functions/invalid-argument')return false;
    if(i===attempts-1)return false;
    await waitMs(2000);
   }
  }
  return false;
 }
 const openHome=()=>{if(!ensure().currentUser){return;}msg.textContent='';verify.hidden=true;root.hidden=true;document.documentElement.dataset.assifitPurchase='verified';const cloud=document.querySelector('#asfCloud');if(cloud){cloud.textContent='로그아웃';cloud.onclick=async()=>{await ensure().signOut();window.ASSIFIT_ACCOUNT=null;try{document.documentElement.dataset.assifitPurchase='';}catch(_){}root.hidden=false;setMode('login');syncBadge(null);};}window.assifitBasicShared?.load?.();syncReferralButton(true);try{getAccountInfo().then(info=>applyAccount(info)).catch(()=>{});}catch(_){}};
 const showEntitlement=()=>{if(!ensure().currentUser){setMode('login');return;}root.hidden=false;msg.textContent='';verify.hidden=true;q('#entitlementBox').hidden=false;submit.disabled=true;syncReferralButton(false);updatePriceLabel();const nm=ensure().currentUser&&ensure().currentUser.displayName;const nameInput=q('#payName');if(nm&&nameInput&&!nameInput.value)nameInput.value=nm;};
 const VERIFY_SENT_MSG='인증 메일을 보냈습니다. 메일함(스팸함 포함)에서 링크를 누른 뒤 아래 <b>인증 완료 확인</b> 버튼을 눌러 주세요.';
 const VERIFY_WAIT_MSG='회원가입 시 보낸 인증 메일이 아직 확인되지 않았습니다. 메일함(스팸함 포함)에서 인증 링크를 누른 뒤 아래 <b>인증 완료 확인</b> 버튼을 눌러 주세요.';
 const retryable=e=>{const c=String(e?.code||'').toLowerCase();return c==='auth/too-many-requests'||c==='auth/network-request-failed'||c==='auth/internal-error'||c==='auth/timeout';};
 const verifyFailMsg=e=>{const c=String(e?.code||'').toLowerCase();if(c==='auth/too-many-requests')return '인증 메일 발송 요청이 잠시 제한되었습니다. 1분쯤 뒤 아래 <b>인증 메일 재발송</b> 버튼을 눌러 주세요.';if(c==='auth/network-request-failed')return '네트워크가 불안정해 인증 메일을 보내지 못했습니다. 연결을 확인한 뒤 아래 <b>인증 메일 재발송</b> 버튼을 눌러 주세요.';return '인증 메일을 보내지 못했습니다. 아래 <b>인증 메일 재발송</b> 버튼을 눌러 다시 받아 주세요.';};
 const verifyFailShort=e=>{const c=String(e?.code||'').toLowerCase();return c==='auth/too-many-requests'?'요청이 잠시 제한되었습니다. 1분 뒤 재발송을 눌러 주세요.':'인증 메일을 보내지 못했습니다. 재발송을 눌러 주세요.';};
 const sendVerifyEmail=async user=>{let lastErr=null;for(let attempt=0;attempt<3;attempt++){try{await user.getIdToken(true);await user.sendEmailVerification();return{ok:true,attempts:attempt+1};}catch(e){lastErr=e;if(!retryable(e)||attempt===2)break;await waitMs(attempt===0?4000:12000);}}return{ok:false,error:lastErr};};
 const showVerify=(user,note)=>{msg.textContent='';verify.hidden=false;q('#entitlementBox').hidden=true;submit.disabled=true;verify.dataset.uid=user.uid;const vm=q('#verifyMsg');if(!vm)return;if(note){vm.innerHTML=note;verify.dataset.sent='1';}else if(verify.dataset.sent!=='1'){vm.innerHTML=VERIFY_WAIT_MSG;}};
 const continueUser=async user=>{
  if(!user)return;const u=ensure().currentUser||user;if(!ensure().currentUser)return;
  let info=null;try{info=await getAccountInfo();}catch(_){info=null;}
  if(!ensure().currentUser)return;
  if(info)applyAccount(info);else{const ent=await entitlement().catch(()=>({}));if(ent&&ent.uid)applyAccount(ent);}
  const ret=returnInfo();
  // /pay 에서 돌아온 주문 번호가 로컬 대기 기록에 없으면 그 주문 번호를 대기 기록으로 채택한다(베이직/구독 종류는 서버 응답으로 가린다).
  if(ret.o&&ORDER_ID_RE.test(ret.o)){
   const tp=tierPendingInfo(),bp=pendingInfo();
   const matchTier=Boolean(tp&&tp.paymentId===ret.o),matchBasic=Boolean(bp&&bp.paymentId===ret.o);
   try{
    if(matchTier&&ret.txn){tp.txn=ret.txn;localStorage.setItem(TIER_PENDING,JSON.stringify(tp));}
    if(matchBasic&&ret.txn){bp.txn=ret.txn;localStorage.setItem(PENDING_PAY_KEY,JSON.stringify(bp));}
    if(!matchTier&&!matchBasic){localStorage.setItem(PENDING_PAY_KEY,JSON.stringify({uid:u.uid||'',paymentId:ret.o,fromReturn:true,createdAt:Date.now()}));}
   }catch(_){}
  }
  if(info&&(info.isOperator===true||info.active===true)){
   const doneBasic=await resumePendingPayment(u,ret);
   if(!doneBasic)await resumeTierPayment(u,ret);
   openHome();
  }else{
   showEntitlement();
   const doneBasic=await resumePendingPayment(u,ret);
   if(doneBasic){openHome();}
   else{const doneTier=await resumeTierPayment(u,ret);if(doneTier)openHome();}
  }
  if(ret.paid||ret.o||ret.txn)clearReturnParams();
  if(new URLSearchParams(location.search).get('buy')==='1'){const b=q('#payBtn');if(b&&!b.disabled)b.scrollIntoView({block:'center'});}
 };
 q('#asfAuthForm').onsubmit=async ev=>{ev.preventDefault();msg.textContent='처리 중입니다…';if(mode!=='signup'){try{const user=(await ensure().signInWithEmailAndPassword(email.value.trim(),password.value)).user;await continueUser(user);}catch(e){msg.textContent=koErr(e,'로그인에 실패했습니다.');}return;}if(!emailChecked){msg.textContent='이메일 중복 확인을 먼저 해 주세요.';return;}if(password.value!==confirm.value){msg.textContent='비밀번호가 서로 다릅니다.';return;}signingUp=true;submit.disabled=true;try{const auth=ensure();const c=await auth.createUserWithEmailAndPassword(email.value.trim(),password.value);const user=c.user;try{const nm=q('#asfName').value.trim();if(nm)await user.updateProfile({displayName:nm});}catch(_){}msg.textContent='인증 메일을 보내는 중입니다…';const sent=await sendVerifyEmail(user);if(sent.ok){showVerify(user,VERIFY_SENT_MSG);}else{showVerify(user,verifyFailMsg(sent.error));msg.textContent=verifyFailShort(sent.error);}}catch(e){submit.disabled=false;msg.textContent=koErr(e,'회원가입에 실패했습니다. 잠시 후 다시 시도해 주세요.');}finally{signingUp=false;}};
 q('#googleLogin').onclick=async()=>{msg.textContent='Google 로그인 중입니다…';try{const user=(await ensure().signInWithPopup(new firebase.auth.GoogleAuthProvider())).user;await continueUser(user);}catch(e){msg.textContent=koErr(e,'Google 로그인에 실패했습니다.');}};
 q('#verifyCheck').onclick=async()=>{const user=ensure().currentUser;if(!user){msg.textContent='다시 로그인해 주세요.';return;}await user.reload();if(!user.emailVerified){msg.textContent='아직 이메일 인증이 확인되지 않았습니다.';return;}await continueUser(user);};
 q('#verifyOther').onclick=async()=>{await ensure().signOut();root.hidden=false;setMode('login');};
 q('#verifyResend').onclick=async()=>{const btn=q('#verifyResend');if(btn.disabled)return;btn.disabled=true;msg.textContent='인증 메일을 다시 보내는 중입니다…';try{const user=ensure().currentUser;if(!user){msg.textContent='다시 로그인해 주세요.';return;}const sent=await sendVerifyEmail(user);const vm=q('#verifyMsg');if(sent.ok){if(vm)vm.innerHTML=VERIFY_SENT_MSG;verify.dataset.sent='1';msg.textContent='인증 메일을 다시 보냈습니다. 메일함(스팸함 포함)을 확인해 주세요.';}else{if(vm)vm.innerHTML=verifyFailMsg(sent.error);msg.textContent=verifyFailShort(sent.error);}}catch(e){msg.textContent=koErr(e,'인증 메일 재발송에 실패했습니다.');}finally{btn.disabled=false;}};
 reset.onclick=async()=>{try{await ensure().sendPasswordResetEmail(email.value.trim());msg.textContent='비밀번호 재설정 메일을 보냈습니다.';}catch(e){msg.textContent=koErr(e,'이메일을 확인해 주세요.');}};
 q('#giftSubmit').onclick=async()=>{const btn=q('#giftSubmit');if(btn.disabled)return;btn.disabled=true;try{const r=await call('redeemAssifitGiftCode')({code:q('#giftCode').value});const d=r.data||{};if(d.active){if(d.status==='already-higher'){msg.textContent=d.message||'이미 더 높은 등급을 사용 중입니다.';return;}if(d.status==='operator'){msg.textContent='운영자 계정은 모든 기능을 이미 사용할 수 있습니다.';return;}if(d.referralFallbackFrom)msg.textContent='등록 완료! 초대코드는 '+d.referralCode+' 로 발급되었습니다.';openHome();}}catch(e){msg.textContent=koErr(e,'선물코드 등록에 실패했습니다.');}finally{btn.disabled=false;}};

 /* ---------- 초대코드 · 결제 ---------- */
 const rmsg=(text,kind)=>{const el=q('#referralMsg');if(!el)return;el.textContent=text||'';el.className='asf-referral-msg'+(kind?' '+kind:'');};
 const updatePriceLabel=()=>{const price=q('#payPrice'),pay=q('#payBtn');if(price)price.textContent=won(appliedReferral.amount)+'원';if(pay)pay.textContent='결제하기 ('+won(appliedReferral.amount)+'원)';};
 q('#referralApply').onclick=async()=>{
  const input=q('#referralCode');const raw=(input?.value||'').trim().toUpperCase();
  if(!raw){appliedReferral={code:'',amount:PRICE.open};updatePriceLabel();rmsg('');return;}
  rmsg('확인 중입니다…');
  try{const r=await call('validateAssifitReferralCode')({code:raw});const d=r.data||{};
   if(d.valid){appliedReferral={code:d.code,amount:d.finalAmount};updatePriceLabel();rmsg((d.referrerDisplayName||'초대')+' 코드 적용 · '+won(d.discountAmount)+'원 할인',"ok");}
   else{appliedReferral={code:'',amount:PRICE.open};updatePriceLabel();rmsg(d.message||'사용할 수 없는 초대코드입니다.','bad');}
  }catch(e){appliedReferral={code:'',amount:PRICE.open};updatePriceLabel();rmsg(koErr(e,'초대코드를 확인하지 못했습니다.'),'bad');}
 };
 q('#referralCode').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();q('#referralApply').click();}});


 async function finishPayment(paymentId,transactionId){
  const r=await call('completeAssifitPayment')({paymentId,...(transactionId?{transactionId}:{})});
  const d=r.data||{};
  if(d.active===true){clearPending();return {done:true};}
  return d||{};
 }
 async function resumePendingPayment(user,ret){
  const info=pendingInfo();
  const o=(ret&&ret.o)||'';
  const tp=tierPendingInfo();
  // 돌아온 주문 번호가 월 구독 대기 건이면 이 함수는 건너뛰고 resumeTierPayment 가 처리한다.
  if(tp&&tp.paymentId===o&&!(info&&info.paymentId===o))return false;
  const paymentId=(o&&ORDER_ID_RE.test(o))?o:((info&&info.paymentId)||'');
  if(!paymentId)return false;
  if(info&&info.uid&&user&&info.uid!==user.uid){clearPending();return false;}
  const txn=(ret&&ret.o===paymentId&&ret.txn)||(info&&info.txn)||'';
  const isReturn=Boolean(txn)||Boolean(ret&&ret.paid&&o===paymentId);
  const attempts=isReturn?6:1;
  msg.textContent='결제를 확인하고 있습니다…';
  for(let i=0;i<attempts;i++){
   let d={};
   try{
    d=await finishPayment(paymentId,i===0&&txn?txn:'');
   }catch(e){
    const c=String(e?.code||'').toLowerCase();
    if(c==='functions/not-found'||c==='functions/invalid-argument'){clearPending();msg.textContent='';return false;}
    if(i===attempts-1){msg.textContent=koErr(e,'결제를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.');return false;}
    await waitMs(2000);continue;
   }
   if(d&&d.done)return true;
   if(d&&d.legacy===true){clearPending();msg.textContent='';return false;}
   if(d&&d.tierOrder===true){clearPending();msg.textContent='';return await resumeTierPayment(user,ret);}
   if(d&&d.pending===true){
    if(i<attempts-1){await waitMs(2000);continue;}
    // 웹훅이 아직 도착하지 않았을 수 있다. 대기 기록은 남겨 두고 다음 로그인·새로고침 때 다시 확인한다.
    msg.textContent=isReturn?'결제를 확인하고 있습니다. 잠시 후 새로고침해 주세요.':'';
    return false;
   }
   msg.textContent='';return false;
  }
  return false;
 }
 q('#payBtn').onclick=async()=>{
  const btn=q('#payBtn');if(btn.disabled)return;btn.disabled=true;
  rmsg('');
  try{
   msg.textContent='결제창을 준비하고 있습니다…';
   const phone=(q('#payPhone').value||'').replace(/[^0-9]/g,'');
   const buyerName=(q('#payName').value||'').trim();
   if(buyerName.length<1){msg.textContent='이름을 입력해 주세요.';btn.disabled=false;return;}
   if(!/^01[0-9]{8,9}$/.test(phone)){msg.textContent='휴대폰 번호를 정확히 입력해 주세요. (예: 01012345678)';btn.disabled=false;return;}
   const prep=await call('prepareAssifitPayment')({referralCode:appliedReferral.code||'',buyerName,buyerPhone:phone,returnTo:returnTarget()});
   const d=prep.data||{};
   if(!d.checkoutUrl)throw new Error('결제 주소를 받지 못했습니다. 잠시 후 다시 시도해 주세요.');
   const user=ensure().currentUser||{};
   try{localStorage.setItem(PENDING_PAY_KEY,JSON.stringify({uid:user.uid||'',paymentId:d.paymentId,kind:'basic',createdAt:Date.now()}));}catch(_){}
   msg.textContent='Paddle 결제창으로 이동합니다…';
   location.href=d.checkoutUrl;
  }catch(e){
   btn.disabled=false;
   const code=String(e?.code||'');
   msg.textContent=code?koErr(e,'결제를 시작하지 못했습니다.'):(e?.message||'결제를 시작하지 못했습니다.');
  }
 };

 /* ---------- 내 초대코드 ---------- */
 function ensureReferralButton(){
  if(document.getElementById('asfReferralBtn'))return;
  const header=document.querySelector('main.app > header')||document.querySelector('header');
  if(!header)return;
  const btn=document.createElement('button');btn.id='asfReferralBtn';btn.type='button';btn.textContent='초대';btn.setAttribute('aria-label','내 초대코드');
  btn.addEventListener('click',()=>{const info=window.ASSIFIT_ACCOUNT;if(info&&info.isOperator&&window.assifitOperatorConsole&&typeof window.assifitOperatorConsole.open==='function'){window.assifitOperatorConsole.open();return;}openReferralModal();});
  const badge=header.querySelector('.edition-badge');
  if(badge&&badge.parentNode===header)badge.insertAdjacentElement('afterend',btn);else header.appendChild(btn);
 }
 function syncReferralButton(visible){const btn=document.getElementById('asfReferralBtn');if(btn)btn.hidden=!visible;}
 ensureReferralButton();

 function ensureReferralModal(){
  let modal=document.getElementById('asfReferralModal');
  if(modal)return modal;
  modal=document.createElement('div');modal.id='asfReferralModal';modal.hidden=true;
  modal.innerHTML='<div class="rf-card" role="dialog" aria-modal="true" aria-labelledby="rfTitle"><header><h2 id="rfTitle">내 초대코드</h2><button type="button" class="rf-close" aria-label="닫기">×</button></header><div id="rfBody"><p class="rf-empty">불러오는 중입니다…</p></div></div>';
  document.body.appendChild(modal);
  modal.querySelector('.rf-close').onclick=()=>{modal.hidden=true;};
  modal.addEventListener('click',e=>{if(e.target===modal)modal.hidden=true;});
  return modal;
 }
 async function openReferralModal(){
  const modal=ensureReferralModal(),body=modal.querySelector('#rfBody');
  modal.hidden=false;body.innerHTML='<p class="rf-empty">불러오는 중입니다…</p>';
  if(!ensure().currentUser){body.innerHTML='<p class="rf-empty">로그인 후 이용해 주세요.</p>';return;}
  try{
   const r=await call('getMyAssifitReferralInfo')();const d=r.data||{};
   renderReferralBody(body,d);
  }catch(e){body.innerHTML='<p class="rf-empty">'+String(e?.message||'초대 정보를 불러오지 못했습니다.')+'</p>';}
 }
 function renderReferralBody(body,d){
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  if(!d.hasEntitlement){body.innerHTML='<p class="rf-sub">베이직 이용권을 먼저 구매하면 내 초대코드가 발급됩니다.</p><button type="button" id="rfGoBuy" style="width:100%;border:0;border-radius:12px;background:#3e8eaf;color:#fff;font-weight:700;padding:12px">이용권 구매하기</button>';const go=body.querySelector('#rfGoBuy');if(go)go.onclick=()=>{const m=document.getElementById('asfReferralModal');if(m)m.hidden=true;showEntitlement();};return;}
  const s=d.summary||{};
  const label=d.isVip?'현금 정산':'적립금';
  body.innerHTML=
   (d.code?'<div class="rf-code"><strong>'+esc(d.code)+'</strong><button type="button" id="rfCopy">복사</button></div>':'<div class="rf-code"><strong>발급 전</strong><button type="button" id="rfIssue">발급하기</button></div>')+
   '<p class="rf-sub">초대하시는 분께 내 추천코드를 알려 주세요.<br>초대받으시는 분은 오픈 특가에서 10% 추가 할인('+won(PRICE.discount)+'원)되어 '+won(PRICE.referral)+'원에 구매하며,<br>'+(d.isVip?'원장님께는 결제 금액의 15%가 현금으로 정산됩니다.':'원장님은 결제 금액의 5%가 적립되어 월 구독료로 사용하실 수 있습니다. (오픈 1개월 특가 기간에도 적용 · '+won(PRICE.referral)+'원 결제 시 '+won(Math.round(PRICE.referral*0.05))+'원 적립)')+'</p>'+ 
   '<p class="rf-msg" id="rfIssueMsg"></p>'+
   '<div class="rf-stats"><div class="rf-stat"><span>초대 인원</span><b>'+won(d.invitedCount)+'명</b></div><div class="rf-stat"><span>'+(d.isVip?'정산 가능':'적립 확정')+'</span><b>'+won(s.confirmedAmount)+'원</b></div><div class="rf-stat"><span>'+(d.isVip?'정산 대기':'적립 대기')+'</span><b>'+won(s.pendingAmount)+'원</b></div></div>'+
   '<p class="rf-sub" style="margin-top:-4px">지급 완료 '+won(s.paidAmount)+'원 · 전체 '+won(s.totalAmount)+'원 '+(label)+'</p>'+
   (d.isVip?'<div class="rf-account"><h3>정산 받을 계좌</h3><div class="rf-row"><input id="rfBank" placeholder="은행 (예: 국민은행)" value="'+esc((d.payoutAccount||{}).bank||'')+'"><input id="rfHolder" placeholder="예금주" value="'+esc((d.payoutAccount||{}).holder||'')+'"></div><div class="rf-row"><input id="rfAccount" placeholder="계좌번호" inputmode="numeric" value="'+esc((d.payoutAccount||{}).accountNumber||'')+'"></div><button type="button" id="rfSaveAccount">계좌 저장</button><p class="rf-msg" id="rfAccountMsg"></p></div>':'')+
   '<h3 style="font-size:12px;margin:12px 0 2px;color:#4b6876">초대 내역</h3>'+
   (d.referrals&&d.referrals.length?'<ul class="rf-list">'+d.referrals.map(x=>'<li><div>'+esc(x.name)+'<small>'+esc(x.at)+'</small></div><div style="text-align:right"><b>'+esc(x.statusLabel)+'</b><small>'+won(x.amount)+'원</small></div></li>').join('')+'</ul>':'<p class="rf-empty">아직 초대한 원장님이 없습니다.</p>');
  const copy=body.querySelector('#rfCopy');
  if(copy)copy.onclick=async()=>{const code=String(d.code||'');try{await navigator.clipboard.writeText(code);copy.textContent='복사됨';setTimeout(()=>{copy.textContent='복사';},1500);}catch(_){window.prompt('아래 코드를 복사해 주세요.',code);}};
  const issueBtn=body.querySelector('#rfIssue');
  if(issueBtn)issueBtn.onclick=async()=>{
   if(issueBtn.disabled)return;
   const msgEl=body.querySelector('#rfIssueMsg');
   issueBtn.disabled=true;issueBtn.textContent='발급 중…';
   if(msgEl){msgEl.style.color='';msgEl.textContent='';}
   try{
    const res=await call('issueMyAssifitReferralCode')();
    const issued=res.data||{};
    if(!issued.code)throw new Error('초대코드를 발급하지 못했습니다.');
    const info=await call('getMyAssifitReferralInfo')();
    renderReferralBody(body,info.data||{});
    const done=body.querySelector('#rfIssueMsg');
    if(done){done.style.color='#2f7d5b';done.textContent='초대코드를 발급했어요.';}
   }catch(e){
    issueBtn.disabled=false;issueBtn.textContent='발급하기';
    if(msgEl)msgEl.textContent=koErr(e,'초대코드를 발급하지 못했습니다.');
   }
  };
  const saveBtn=body.querySelector('#rfSaveAccount');
  if(saveBtn)saveBtn.onclick=async()=>{
   const msgEl=body.querySelector('#rfAccountMsg');msgEl.textContent='저장 중입니다…';
   try{await call('saveMyAssifitPayoutAccount')({bank:body.querySelector('#rfBank').value,accountNumber:body.querySelector('#rfAccount').value,holder:body.querySelector('#rfHolder').value});msgEl.style.color='#2f7d5b';msgEl.textContent='계좌를 저장했습니다.';}
   catch(e){msgEl.style.color='#b34d5b';msgEl.textContent=koErr(e,'계좌를 저장하지 못했습니다.');}
  };
 }

 /* ---------- 기능 첫 사용 기록(정산 확정) ---------- */
 function hookFirstUse(){
  document.addEventListener('click',e=>{
   const target=e.target;
   const link=target&&target.closest?target.closest('a.card.brow,a.card.lip,a[href*="20-"][class*="card"]'):null;
   if(!link)return;
   const href=link.getAttribute('href');if(!href||link.dataset.asfFirstUse==='1')return;
   link.dataset.asfFirstUse='1';
   const feature=link.classList.contains('lip')?'lip':'brow';
   e.preventDefault();
   Promise.race([
    call('markAssifitFirstUse')({feature}).catch(()=>null),
    waitMs(1200)
   ]).then(()=>{location.href=href;});
  },true);
 }

 ensure().onAuthStateChanged(user=>{if(signingUp)return;if(user){continueUser(user).catch(()=>{root.hidden=false;setMode('login');});}else{root.hidden=false;setMode('login');syncReferralButton(false);window.ASSIFIT_ACCOUNT=null;}});
 hookFirstUse();
}
window.bootBasicAccountAuth=boot;
})();
