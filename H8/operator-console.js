/* 어시핏 운영자 콘솔
 * 운영자 계정에서 헤더의 [초대]를 누르면 왼쪽 슬라이드 서랍(메뉴)이 열리고,
 * 항목을 고르면 서랍이 닫히며 그 화면만 전체 화면으로 열립니다.
 *   1) 일반회원 · 등급별 관리
 *   2) 선물코드 발급 (등급 + 기간)
 *   3) VIP 초대 관리 (초대코드·현황·15% 현금 정산)
 *   4) 결제 · 문의 관리
 */
(function () {
  'use strict';
  if (window.__asfOperatorConsoleLoaded) return;
  window.__asfOperatorConsoleLoaded = true;

  const TIER_LABEL = { basic: '베이직', standard: '스탠다드', premium: '프리미엄', max: '맥스', none: '미등록' };
  const MONTHLY = ['standard', 'premium', 'max'];
  const PERIODS = [['1', '1개월'], ['3', '3개월'], ['6', '6개월'], ['12', '12개월'], ['lifetime', '평생']];
  const INQ_CATEGORIES = [
    ['account', '로그인 · 결제 · 이용권'],
    ['usage', '사용법 · 기능 질문'],
    ['bug', '오류 · 버그 신고'],
    ['feature', '기능 요청 · 개선'],
    ['etc', '제휴 · 광고 · 기타']
  ];
  const STATE = { screen: 'menu', filter: 'all', members: [], counts: {}, busy: false, inqStatus: 'pending', inqCategory: 'all', inquiries: [], inqLoaded: false };
  const inqCategoryLabel = key => (INQ_CATEGORIES.find(c => c[0] === key) || ['etc', '제휴 · 광고 · 기타'])[1];

  const fn = () => firebase.app().functions('asia-northeast3');
  const call = (name, data) => fn().httpsCallable(name)(data || {});
  const api = async (name, data) => (await call(name, data)).data || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const won = n => Number(n || 0).toLocaleString('ko-KR');
  const isDark = () => document.documentElement.getAttribute('data-asf-theme') === 'dark';
  const el = id => document.getElementById(id);

  const STYLE = `
#asfOpDrawer{position:fixed;inset:0;z-index:100010;display:block}
#asfOpDrawer[hidden]{display:none!important}
#asfOpDrawer .asfop-mask{position:absolute;inset:0;background:rgba(20,40,56,.46)}
#asfOpDrawer .asfop-panel{position:relative;width:min(90vw,380px);max-width:380px;height:100%;background:#fff;color:#263d4d;box-shadow:8px 0 30px rgba(16,42,60,.22);display:flex;flex-direction:column;transform:translateX(-102%);transition:transform .22s ease;overflow:auto;padding:14px 0 calc(20px + env(safe-area-inset-bottom))}
#asfOpDrawer.open .asfop-panel{transform:none}
.asfop-head{display:flex;align-items:center;justify-content:space-between;padding:2px 16px 12px;border-bottom:1px solid #e6eff5}
.asfop-head b{font-size:16px;font-weight:800;color:#1d3c50;display:flex;align-items:center;gap:6px}
.asfop-head b span{font-size:10px;font-weight:700;color:#2f7fa3;background:rgba(62,142,175,.14);border:1px solid rgba(62,142,175,.4);border-radius:999px;padding:2px 7px}
.asfop-head button{border:0;background:#f0f6fa;width:30px;height:30px;border-radius:50%;color:#708796;font-size:17px;line-height:1;cursor:pointer}
.asfop-menu{display:flex;flex-direction:column;gap:2px;padding:8px}
.asfop-menu button{display:grid;grid-template-columns:1fr auto;grid-template-areas:"title arrow" "desc arrow";gap:3px 8px;text-align:left;border:0;background:none;padding:13px 10px;border-radius:12px;font-family:inherit;color:#2b4b5c;cursor:pointer}
.asfop-menu button:active{background:#f1f8fc}
.asfop-menu strong{grid-area:title;font-size:14px;font-weight:700}
.asfop-menu small{grid-area:desc;font-size:11px;line-height:1.45;color:#7d949f;word-break:keep-all}
.asfop-menu .asfop-arrow{grid-area:arrow;align-self:center;font-size:16px;color:#9db4c1}
.asfop-note{padding:10px 18px;font-size:11px;color:#8aa1af;line-height:1.55}
.asfop-signout{margin:4px 16px 0;border:0;border-radius:10px;background:#f2f7fa;color:#5b7480;font:600 12px inherit;padding:10px;cursor:pointer}

#asfOpScreen{position:fixed;inset:0;z-index:100009;background:#eef6fa;color:#263d4d;overflow:auto;display:block}
#asfOpScreen[hidden]{display:none!important}
.asfop-inner{max-width:560px;width:100%;margin:0 auto;padding:12px 14px calc(28px + env(safe-area-inset-bottom));box-sizing:border-box}
.asfop-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 8px}
.asfop-bar button{border:0;border-radius:10px;background:#fff;color:#3e6b82;font:700 12px inherit;padding:9px 12px;cursor:pointer;box-shadow:0 2px 8px #16394a12}
.asfop-bar button.home{background:#3e8eaf;color:#fff}
.asfop-title{margin:6px 0 12px;font-size:18px;font-weight:800;color:#1d3c50}
.asfop-sub{margin:-6px 0 12px;font-size:11.5px;color:#7d949f;line-height:1.55;word-break:keep-all}
.asfop-tabs{display:flex;flex-wrap:wrap;gap:4px;padding:2px 0 10px}
.asfop-tabs button{flex:none;border:1px solid #d7e6ee;background:#fff;color:#4b6876;border-radius:999px;padding:5px 8px;font:600 11px inherit;cursor:pointer;white-space:nowrap}
.asfop-tabs button[aria-pressed="true"]{background:#3e8eaf;border-color:#3e8eaf;color:#fff}
.asfop-tabs button i{font-style:normal;opacity:.75;margin-left:3px;font-size:11px}
.asfop-card{background:#fff;border:1px solid #deebf2;border-radius:14px;padding:11px 12px;margin:0 0 8px;box-shadow:0 2px 10px #16394a0d}
.asfop-card .top{display:flex;align-items:center;justify-content:space-between;gap:8px}
.asfop-card .who{min-width:0}
.asfop-card .who b{display:block;font-size:13.5px;color:#23485c;word-break:break-all}
.asfop-card .who small{display:block;font-size:11px;color:#8aa0ae;margin-top:2px;word-break:break-all}
.asfop-tag{flex:none;font-size:10.5px;font-weight:800;border-radius:999px;padding:3px 8px;background:#eef3f6;color:#5b7480;white-space:nowrap}
.asfop-tag.basic{background:#e8eff6;color:#4b6b86}
.asfop-tag.standard{background:#e6f4ec;color:#2f7d5b}
.asfop-tag.premium{background:#eef1fb;color:#4a5fa8}
.asfop-tag.max{background:#fdeef4;color:#a8456a}
.asfop-tag.none{background:#f1f1f3;color:#8a8f96}
.asfop-tag.operator{background:rgba(62,142,175,.14);color:#2f7fa3}
.asfop-tag.vip{background:#fff4e2;color:#9a6a17}
.asfop-meta{font-size:11.5px;color:#5b7480;line-height:1.6;margin-top:6px;word-break:keep-all}
.asfop-meta b{color:#2d5468}
.asfop-days{font-weight:800;color:#5f8f36}
.asfop-days.bad{color:#b3576f}
.asfop-edit{display:flex;gap:5px;align-items:center;margin-top:8px;flex-wrap:wrap}
.asfop-edit select{flex:1 1 92px;min-width:0;box-sizing:border-box;padding:8px 6px;border:1px solid #d3e2e9;border-radius:9px;font:12px inherit;background:#fff;color:#2b4b5c}
.asfop-edit button{flex:none;border:0;border-radius:9px;background:#3e8eaf;color:#fff;font:700 12px inherit;padding:9px 11px;cursor:pointer;white-space:nowrap}
.asfop-edit button[hidden]{display:none!important}
.asfop-form label{display:block;font-size:11.5px;color:#5b7480;margin:0 0 8px}
.asfop-form label[hidden]{display:none!important}
.asfop-form select,.asfop-form input{display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:10px;border:1px solid #d3e2e9;border-radius:10px;font:inherit;background:#fff;color:#2b4b5c}
.asfop-form .row{display:flex;gap:6px}
.asfop-form .row>*{flex:1;min-width:0}
.asfop-form .check{display:flex;align-items:center;gap:7px;font-size:12px;color:#40606f;margin:2px 0 10px}
.asfop-form .check input{width:auto;margin:0}
.asfop-btn{border:0;border-radius:10px;background:#3e8eaf;color:#fff;font:700 13px inherit;padding:11px 14px;cursor:pointer}
.asfop-btn.wide{width:100%}
.asfop-btn.gray{background:#eef5f8;color:#4b6876}
.asfop-btn[disabled]{opacity:.55;cursor:default}
.asfop-msg{min-height:16px;font-size:11.5px;color:#b34d5b;line-height:1.5;margin:6px 0 0;word-break:keep-all}
.asfop-msg.ok{color:#2f7d5b}
.asfop-empty{font-size:12px;color:#8aa0ae;padding:12px 2px;line-height:1.6}
.asfop-code{display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid #eef4f7;padding:9px 0}
.asfop-code:last-child{border-bottom:0}
.asfop-code code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px;color:#28607a;word-break:break-all}
.asfop-code small{display:block;font-size:10.5px;color:#8aa0ae;margin-top:2px}
.asfop-code button{flex:none;border:0;border-radius:8px;background:#eef5f8;color:#405c69;font:700 11px inherit;padding:7px 9px;cursor:pointer}
.asfop-stats{display:flex;gap:6px;margin:0 0 10px}
.asfop-stat{flex:1;background:#fff;border:1px solid #deebf2;border-radius:12px;padding:9px 6px;text-align:center}
.asfop-stat span{display:block;font-size:10px;color:#8aa0ae;margin-bottom:3px}
.asfop-stat b{font-size:13px;color:#23485c}
.asfop-sect{margin:16px 0 6px;font-size:13px;font-weight:800;color:#2d5468;display:flex;align-items:center;justify-content:space-between;gap:8px}
.asfop-sect .asfop-mini{font-size:11px;font-weight:600;color:#6d8898;border:1px solid #d7e6ee;background:#fff;border-radius:999px;padding:5px 9px;cursor:pointer}
.asfop-inq .body{white-space:pre-line;font-size:12px;color:#3d5f70;line-height:1.6;margin-top:7px;word-break:break-word}
.asfop-inq .acts{display:flex;gap:5px;margin-top:7px;flex-wrap:wrap}
.asfop-inq .acts button{border:0;border-radius:8px;background:#eef5f8;color:#405c69;font:700 11px inherit;padding:7px 10px;cursor:pointer}
.asfop-inq .acts button.primary{background:#3e8eaf;color:#fff}
.asfop-inq .acts button[hidden]{display:none!important}
.asfop-cat{display:inline-block;font-size:10.5px;font-weight:800;border-radius:8px;padding:2px 7px;margin-right:5px;vertical-align:2px;white-space:nowrap;background:#eef3f6;color:#5b7480;border:1px solid rgba(91,116,128,.18)}
.asfop-cat.account{background:#eaf3fb;color:#3a6f9c;border-color:rgba(58,111,156,.22)}
.asfop-cat.usage{background:#e9f5ee;color:#2f7d5b;border-color:rgba(47,125,91,.22)}
.asfop-cat.bug{background:#fdeef0;color:#b0465a;border-color:rgba(176,70,90,.22)}
.asfop-cat.feature{background:#f1eefb;color:#5d4fa8;border-color:rgba(93,79,168,.22)}
.asfop-cat.etc{background:#f2f2f4;color:#767c85;border-color:rgba(118,124,133,.2)}
.asfop-chips{display:flex;flex-wrap:wrap;gap:4px;padding:0 0 10px}
.asfop-chips button{flex:none;border:1px dashed #cfdfe8;background:#fff;color:#5b7480;border-radius:9px;padding:5px 8px;font:600 11px inherit;cursor:pointer;white-space:nowrap}
.asfop-chips button[aria-pressed="true"]{border-style:solid;border-color:#3e8eaf;background:#eaf3f8;color:#28607a;font-weight:800}
.asfop-chips button i{font-style:normal;opacity:.7;margin-left:3px;font-size:10px}
.asfop-answer{margin-top:8px;padding:8px 10px;border-radius:10px;background:#f3f9f5;border:1px solid #d6ead9;font-size:11.5px;line-height:1.6;color:#2f5a45;white-space:pre-line;word-break:break-word}
.asfop-answer b{display:block;font-size:10.5px;color:#4b7a61;margin-bottom:3px;letter-spacing:.02em}
.asfop-inq .write{margin-top:8px;display:none}
.asfop-inq .write.open{display:block}
.asfop-inq .write textarea{width:100%;box-sizing:border-box;min-height:76px;padding:9px;border:1px solid #d3e2e9;border-radius:10px;font:12px inherit;line-height:1.6;color:#2b4b5c;background:#fff;resize:vertical}
.asfop-inq .write .send{display:flex;gap:5px;margin-top:6px;align-items:center;flex-wrap:wrap}
.asfop-inq .write .send button{border:0;border-radius:9px;background:#3e8eaf;color:#fff;font:700 12px inherit;padding:9px 12px;cursor:pointer}
.asfop-inq .write .send button.gray{background:#eef5f8;color:#4b6876}
.asfop-nbadge{font-style:normal;font-size:10px;font-weight:800;color:#fff;background:#d9576f;border-radius:999px;padding:1px 6px;margin-left:6px;vertical-align:1px}

html[data-asf-theme="dark"] #asfOpDrawer .asfop-panel{background:#141416;color:#EDEDEF;box-shadow:8px 0 30px rgba(0,0,0,.7)}
html[data-asf-theme="dark"] .asfop-head{border-bottom-color:rgba(255,255,255,.08)}
html[data-asf-theme="dark"] .asfop-head b{color:#fff}
html[data-asf-theme="dark"] .asfop-head b span{color:#7FC4E0;background:rgba(127,196,224,.12);border-color:rgba(127,196,224,.45)}
html[data-asf-theme="dark"] .asfop-head button{background:#1C1C1E;color:#C9CDD4}
html[data-asf-theme="dark"] .asfop-menu button{color:#EDEDEF}
html[data-asf-theme="dark"] .asfop-menu button:active{background:#1F1B1E}
html[data-asf-theme="dark"] .asfop-menu small{color:#A0A6B0}
html[data-asf-theme="dark"] .asfop-arrow{color:#6E747D}
html[data-asf-theme="dark"] .asfop-note{color:#8B9098}
html[data-asf-theme="dark"] .asfop-signout{background:#1C1C1E;color:#C9CDD4}
html[data-asf-theme="dark"] #asfOpScreen{background:#0E0E10;color:#ECECEE}
html[data-asf-theme="dark"] .asfop-bar button{background:#1C1C1E;color:#D6D9DE;box-shadow:none}
html[data-asf-theme="dark"] .asfop-bar button.home{background:#F06292;color:#1A1114}
html[data-asf-theme="dark"] .asfop-title{color:#fff}
html[data-asf-theme="dark"] .asfop-sub{color:#9AA0A8}
html[data-asf-theme="dark"] .asfop-tabs button{background:#1A1A1D;border-color:rgba(255,255,255,.12);color:#C9CDD4}
html[data-asf-theme="dark"] .asfop-tabs button[aria-pressed="true"]{background:#F06292;border-color:#F06292;color:#1A1114}
html[data-asf-theme="dark"] .asfop-card{background:#161618;border-color:rgba(255,255,255,.09);box-shadow:none}
html[data-asf-theme="dark"] .asfop-card .who b{color:#ECECEE}
html[data-asf-theme="dark"] .asfop-card .who small{color:#8B9098}
html[data-asf-theme="dark"] .asfop-meta{color:#A0A6B0}
html[data-asf-theme="dark"] .asfop-meta b{color:#DDE0E5}
html[data-asf-theme="dark"] .asfop-days{color:#A6D67C}
html[data-asf-theme="dark"] .asfop-days.bad{color:#F06292}
html[data-asf-theme="dark"] .asfop-tag{background:#232326;color:#C9CDD4}
html[data-asf-theme="dark"] .asfop-tag.basic{background:#1E262E;color:#9FBFD6}
html[data-asf-theme="dark"] .asfop-tag.standard{background:#17251D;color:#A6D67C}
html[data-asf-theme="dark"] .asfop-tag.premium{background:#1C1F2C;color:#AEB8EE}
html[data-asf-theme="dark"] .asfop-tag.max{background:#2A1A21;color:#F3A0BE}
html[data-asf-theme="dark"] .asfop-tag.none{background:#232326;color:#8B9098}
html[data-asf-theme="dark"] .asfop-tag.vip{background:#2A2214;color:#E8C279}
html[data-asf-theme="dark"] .asfop-form label{color:#A0A6B0}
html[data-asf-theme="dark"] .asfop-form select,html[data-asf-theme="dark"] .asfop-form input,html[data-asf-theme="dark"] .asfop-edit select{background:#1A1A1D;border-color:rgba(255,255,255,.14);color:#ECECEE}
html[data-asf-theme="dark"] .asfop-form .check{color:#C9CDD4}
html[data-asf-theme="dark"] .asfop-btn{background:#F06292;color:#1A1114}
html[data-asf-theme="dark"] .asfop-btn.gray{background:#232326;color:#D6D9DE}
html[data-asf-theme="dark"] .asfop-edit button{background:#F06292;color:#1A1114}
html[data-asf-theme="dark"] .asfop-code{border-bottom-color:rgba(255,255,255,.08)}
html[data-asf-theme="dark"] .asfop-code code{color:#7FC4E0}
html[data-asf-theme="dark"] .asfop-code button,html[data-asf-theme="dark"] .asfop-inq .acts button{background:#232326;color:#C9CDD4}
html[data-asf-theme="dark"] .asfop-stat{background:#161618;border-color:rgba(255,255,255,.09)}
html[data-asf-theme="dark"] .asfop-stat b{color:#ECECEE}
html[data-asf-theme="dark"] .asfop-sect{color:#DDE0E5}
html[data-asf-theme="dark"] .asfop-sect .asfop-mini{background:#1C1C1E;border-color:rgba(255,255,255,.14);color:#C9CDD4}
html[data-asf-theme="dark"] .asfop-inq .body{color:#B9BFC7}
html[data-asf-theme="dark"] .asfop-inq .acts button{background:#232326;color:#C9CDD4}
html[data-asf-theme="dark"] .asfop-inq .acts button.primary{background:#F06292;color:#1A1114}
html[data-asf-theme="dark"] .asfop-cat{background:#232326;color:#C9CDD4;border-color:rgba(255,255,255,.1)}
html[data-asf-theme="dark"] .asfop-cat.account{background:#1E262E;color:#9FBFD6}
html[data-asf-theme="dark"] .asfop-cat.usage{background:#17251D;color:#A6D67C}
html[data-asf-theme="dark"] .asfop-cat.bug{background:#2A1A21;color:#F3A0BE}
html[data-asf-theme="dark"] .asfop-cat.feature{background:#1C1F2C;color:#AEB8EE}
html[data-asf-theme="dark"] .asfop-cat.etc{background:#232326;color:#A0A6B0}
html[data-asf-theme="dark"] .asfop-chips button{background:#1A1A1D;border-color:rgba(255,255,255,.14);color:#C9CDD4}
html[data-asf-theme="dark"] .asfop-chips button[aria-pressed="true"]{background:rgba(240,98,146,.16);border-color:#F06292;color:#F7B7CC}
html[data-asf-theme="dark"] .asfop-answer{background:#16211B;border-color:rgba(166,214,124,.28);color:#C6E0B4}
html[data-asf-theme="dark"] .asfop-answer b{color:#A6D67C}
html[data-asf-theme="dark"] .asfop-inq .write textarea{background:#1A1A1D;border-color:rgba(255,255,255,.14);color:#ECECEE}
html[data-asf-theme="dark"] .asfop-inq .write .send button{background:#F06292;color:#1A1114}
html[data-asf-theme="dark"] .asfop-inq .write .send button.gray{background:#232326;color:#D6D9DE}
html[data-asf-theme="dark"] .asfop-empty{color:#8B9098}
`;

  function injectStyle() {
    if (document.getElementById('asfOpStyle')) return;
    const style = document.createElement('style');
    style.id = 'asfOpStyle';
    style.textContent = STYLE;
    document.head.appendChild(style);
  }

  function ensureDrawer() {
    let drawer = document.getElementById('asfOpDrawer');
    if (drawer) return drawer;
    drawer = document.createElement('div');
    drawer.id = 'asfOpDrawer';
    drawer.hidden = true;
    drawer.innerHTML =
      '<div class="asfop-mask" data-op-close></div>' +
      '<aside class="asfop-panel" role="dialog" aria-modal="true" aria-label="운영자 메뉴">' +
      '<div class="asfop-head"><b>운영자 <span>OPERATOR</span></b><button type="button" data-op-close aria-label="운영자 메뉴 닫기">×</button></div>' +
      '<div class="asfop-menu" id="asfOpMenu"></div>' +
      '<p class="asfop-note">항목을 누르면 서랍이 닫히고 그 화면만 열립니다.</p>' +
      '<button type="button" class="asfop-signout" id="asfOpSignout">로그아웃</button>' +
      '</aside>';
    document.body.appendChild(drawer);
    drawer.addEventListener('click', e => {
      if (e.target.closest('[data-op-close]')) { close(); return; }
      const item = e.target.closest('[data-screen]');
      if (item) { showScreen(item.dataset.screen); }
    });
    const signout = drawer.querySelector('#asfOpSignout');
    signout.onclick = async () => {
      try { await firebase.auth().signOut(); } catch (_) {}
      location.reload();
    };
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (drawer && !drawer.hidden) close();
      const screen = document.getElementById('asfOpScreen');
      if (screen && !screen.hidden) { screen.hidden = true; }
    });
    return drawer;
  }

  function ensureScreen() {
    let screen = document.getElementById('asfOpScreen');
    if (screen) return screen;
    screen = document.createElement('div');
    screen.id = 'asfOpScreen';
    screen.hidden = true;
    screen.innerHTML = '<div class="asfop-inner" id="asfOpInner"></div>';
    document.body.appendChild(screen);
    return screen;
  }

  function menuHtml() {
    const pendingInq = Number(STATE.inqPending || 0);
    return [
      ['members', '일반회원 · 등급별 관리', '베이직·스탠다드·프리미엄·맥스 회원, 구매일·남은 일수, 등급·기간 조정'],
      ['gift', '선물코드 발급', '등급 + 이용 기간(1·3·6·12개월·평생)을 골라 발급'],
      ['vip', 'VIP 초대 관리', 'VIP 전용 초대코드 발급, 초대 현황, 15% 현금 정산'],
      ['payments', '게시판 · 문의 관리', '고객 문의를 답변 대기·카테고리별로 모아 보고 답변, 결제 내역 확인'],
    ].map(([key, title, desc]) =>
      '<button type="button" data-screen="' + key + '"><strong>' + title +
      (key === 'payments' && pendingInq > 0 ? '<i class="asfop-nbadge">답변 대기 ' + pendingInq + '</i>' : '') +
      '</strong><small>' + desc + '</small><span class="asfop-arrow" aria-hidden="true">›</span></button>'
    ).join('');
  }

  function open() {
    injectStyle();
    const drawer = ensureDrawer();
    el('asfOpMenu').innerHTML = menuHtml();
    drawer.hidden = false;
    requestAnimationFrame(() => drawer.classList.add('open'));
    refreshInqBadge();
  }

  /* 서랍을 열 때 답변 대기 건수만 조용히 새로 고칩니다. */
  function refreshInqBadge() {
    const account = window.ASSIFIT_ACCOUNT || {};
    if (!account.isOperator) return;
    if (STATE.inqBadgeBusy) return;
    STATE.inqBadgeBusy = true;
    api('listAssifitInquiries', { limit: 200 }).then(data => {
      STATE.inquiries = data.items || [];
      STATE.inqPending = STATE.inquiries.filter(x => inqStatusOf(x) === 'pending').length;
      const menu = el('asfOpMenu');
      const drawer = document.getElementById('asfOpDrawer');
      if (menu && drawer && !drawer.hidden) { menu.innerHTML = menuHtml(); }
    }).catch(() => {}).then(() => { STATE.inqBadgeBusy = false; });
  }
  function close() {
    const drawer = document.getElementById('asfOpDrawer');
    if (!drawer) return;
    drawer.classList.remove('open');
    setTimeout(() => { if (!drawer.classList.contains('open')) drawer.hidden = true; }, 220);
  }
  function goHome() {
    const screen = document.getElementById('asfOpScreen');
    if (screen) screen.hidden = true;
    close();
    const bkHome = document.getElementById('bkHome');
    if (bkHome) { try { bkHome.click(); } catch (_) {} }
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (_) { window.scrollTo(0, 0); }
  }

  function screenHead(title, sub) {
    return '<div class="asfop-bar"><button type="button" data-op-menu>‹ 메뉴 목록</button><button type="button" class="home" data-op-home>어시핏 홈으로</button></div>' +
      '<h2 class="asfop-title">' + title + '</h2>' + (sub ? '<p class="asfop-sub">' + sub + '</p>' : '');
  }
  function bindHead(screen) {
    const menu = screen.querySelector('[data-op-menu]');
    if (menu) menu.onclick = () => open();
    const home = screen.querySelector('[data-op-home]');
    if (home) home.onclick = () => goHome();
  }

  function showScreen(name) {
    injectStyle();
    close();
    const screen = ensureScreen();
    const inner = el('asfOpInner');
    screen.hidden = false;
    screen.scrollTop = 0;
    STATE.screen = name;
    if (name === 'members') return renderMembers(inner, screen);
    if (name === 'gift') return renderGift(inner, screen);
    if (name === 'vip') return renderVip(inner, screen);
    if (name === 'payments') return renderPayments(inner, screen);
    return open();
  }

  /* ---------- 1) 일반회원 · 등급별 관리 ---------- */
  async function renderMembers(inner, screen) {
    inner.innerHTML = screenHead('일반회원 · 등급별 관리', '등급별 회원 수와 구매일·남은 일수를 보고, 등급과 기간을 바로 바꿀 수 있습니다. 같은 등급에서 기간을 저장하면 남은 기간 뒤에 더해집니다.') +
      '<div class="asfop-tabs" id="opTabs"></div><div id="opMemberList"><p class="asfop-empty">불러오는 중입니다…</p></div>';
    bindHead(screen);
    try {
      const data = await api('listAssifitMembers', { tier: STATE.filter });
      STATE.members = data.items || [];
      STATE.counts = data.counts || {};
      renderTabs();
      renderMemberRows(el('opMemberList'), STATE.members);
    } catch (error) {
      el('opMemberList').innerHTML = '<p class="asfop-empty">' + esc(error.message || '회원 목록을 불러오지 못했습니다.') + '</p>';
    }
  }
  function renderTabs() {
    const tabs = el('opTabs');
    if (!tabs) return;
    const counts = STATE.counts || {};
    const list = [['all', '전체'], ['basic', '베이직'], ['standard', '스탠다드'], ['premium', '프리미엄'], ['max', '맥스']];
    tabs.innerHTML = list.map(([key, label]) => {
      const count = key === 'all' ? (counts.all || 0) : (counts[key] || 0);
      return '<button type="button" data-tab="' + key + '" aria-pressed="' + (STATE.filter === key) + '">' + label + '<i>' + count + '</i></button>';
    }).join('');
    tabs.querySelectorAll('[data-tab]').forEach(btn => {
      btn.onclick = async () => {
        STATE.filter = btn.dataset.tab;
        renderTabs();
        const host = el('opMemberList');
        host.innerHTML = '<p class="asfop-empty">불러오는 중입니다…</p>';
        try {
          const data = await api('listAssifitMembers', { tier: STATE.filter });
          STATE.members = data.items || [];
          STATE.counts = data.counts || STATE.counts;
          renderTabs();
          renderMemberRows(host, STATE.members);
        } catch (error) {
          host.innerHTML = '<p class="asfop-empty">' + esc(error.message || '회원 목록을 불러오지 못했습니다.') + '</p>';
        }
      };
    });
  }
  function memberMeta(m) {
    const parts = [];
    if (m.isOperator) {
      parts.push('운영자 계정 · 모든 기능 사용 가능');
      if (m.lastSignIn) parts.push('최근 로그인 ' + esc(m.lastSignIn));
      return parts.join(' · ');
    }
    if (m.tier === 'none') {
      parts.push('아직 이용권 없음');
    } else if (MONTHLY.includes(m.tier)) {
      parts.push('구매일(시작일) <b>' + esc(m.startedAt || '-') + '</b>');
      parts.push('만료 <b>' + (m.lifetime ? '평생' : esc(m.expiresAt || '-')) + '</b>');
      const day = m.lifetime ? '평생' : (m.expired ? '만료' : 'D-' + (m.daysLeft == null ? '-' : m.daysLeft) + '일');
      parts.push('<span class="asfop-days' + (m.expired ? ' bad' : '') + '">' + day + '</span>');
    } else {
      parts.push('구매일 <b>' + esc(m.startedAt || '-') + '</b>');
    }
    if (m.isVip) parts.push('VIP 초대 15%');
    if (m.lastSignIn) parts.push('최근 로그인 ' + esc(m.lastSignIn));
    return parts.join(' · ');
  }
  function memberRow(m) {
    const monthly = MONTHLY.includes(m.tier);
    const tierOptions = ['basic', 'standard', 'premium', 'max'].map(t => '<option value="' + t + '"' + (t === m.tier ? ' selected' : '') + '>' + TIER_LABEL[t] + '</option>').join('');
    const periodOptions = PERIODS.map(([value, label]) => '<option value="' + value + '"' + (value === '1' ? ' selected' : '') + '>' + label + '</option>').join('');
    return '<div class="asfop-card" data-member="' + esc(m.uid) + '">' +
      '<div class="top"><div class="who"><b>' + esc(m.name || m.email || m.uid) + '</b><small>' + esc(m.email || '') + '</small></div>' +
      '<span class="asfop-tag ' + (m.isOperator ? 'operator' : esc(m.tier)) + '">' + (m.isOperator ? '운영자' : esc(m.tierLabel || TIER_LABEL[m.tier] || m.tier)) + (m.isVip ? ' · VIP' : '') + '</span></div>' +
      '<div class="asfop-meta">' + memberMeta(m) + '</div>' +
      (m.isOperator ? '<p class="asfop-sub" style="margin:6px 0 0">운영자 계정은 등급 없이 모든 기능을 사용합니다.</p>' :
      '<div class="asfop-edit"><select data-tier aria-label="등급">' + tierOptions + '</select>' +
      '<select data-period aria-label="이용 기간"' + (monthly ? '' : ' hidden') + '>' + periodOptions + '</select>' +
      '<button type="button" data-save>등급 저장</button></div>') +
      '<p class="asfop-msg" data-msg></p></div>';
  }
  function renderMemberRows(host, rows) {
    if (!host) return;
    if (!rows.length) { host.innerHTML = '<p class="asfop-empty">해당 등급의 회원이 없습니다.</p>'; return; }
    host.innerHTML = rows.map(memberRow).join('');
    host.querySelectorAll('[data-member]').forEach(card => {
      const tierSel = card.querySelector('[data-tier]');
      const periodSel = card.querySelector('[data-period]');
      const saveBtn = card.querySelector('[data-save]');
      if (!tierSel || !saveBtn) return;
      const syncPeriod = () => { if (periodSel) periodSel.hidden = !MONTHLY.includes(tierSel.value); };
      tierSel.onchange = syncPeriod;
      syncPeriod();
      saveBtn.onclick = async () => {
        const msg = card.querySelector('[data-msg]');
        const btn = saveBtn;
        if (btn.disabled) return;
        btn.disabled = true;
        msg.className = 'asfop-msg';
        msg.textContent = '저장 중입니다…';
        try {
          const payload = { uid: card.dataset.member, tier: tierSel.value };
          if (MONTHLY.includes(tierSel.value)) payload.months = periodSel ? periodSel.value : '1';
          await api('updateAssifitMemberTier', payload);
          const data = await api('listAssifitMembers', { tier: STATE.filter });
          STATE.members = data.items || [];
          STATE.counts = data.counts || STATE.counts;
          renderTabs();
          renderMemberRows(host, STATE.members);
        } catch (error) {
          msg.textContent = error.message || '등급을 바꾸지 못했습니다.';
          btn.disabled = false;
        }
      };
    });
  }

  /* ---------- 2) 선물코드 발급 ---------- */
  function renderGift(inner, screen) {
    const tierOptions = ['basic', 'standard', 'premium', 'max'].map(t => '<option value="' + t + '">' + TIER_LABEL[t] + '</option>').join('');
    const periodOptions = PERIODS.map(([value, label]) => '<option value="' + value + '">' + label + '</option>').join('');
    inner.innerHTML = screenHead('선물코드 발급', '등급을 고르고, 월 구독 등급이면 이용 기간까지 골라 발급합니다. 받은 분이 코드를 등록하면 그 등급과 기간이 계정에 적용됩니다.') +
      '<div class="asfop-card asfop-form">' +
      '<label>등급<select id="opGiftTier">' + tierOptions + '</select></label>' +
      '<label id="opGiftPeriodWrap" hidden>이용 기간<select id="opGiftPeriod">' + periodOptions + '</select></label>' +
      '<div class="row"><label>수량<input id="opGiftCount" type="number" min="1" max="100" value="1"></label></div>' +
      '<label class="check"><input type="checkbox" id="opGiftVip"> VIP 원장님 선물코드 (초대 시 15% 현금 정산)</label>' +
      '<label id="opGiftCustomWrap" hidden>전용 초대코드 (선택)<input id="opGiftCustom" maxlength="12" placeholder="예: SURI" autocapitalize="characters"></label>' +
      '<button type="button" class="asfop-btn wide" id="opGiftCreate">선물코드 발급</button>' +
      '<p class="asfop-msg" id="opGiftMsg"></p><div id="opGiftCodes"></div></div>' +
      '<div class="asfop-sect">최근 발급한 선물코드<button type="button" class="asfop-mini" id="opGiftRefresh">새로고침</button></div>' +
      '<div id="opGiftList"><p class="asfop-empty">불러오는 중입니다…</p></div>';
    bindHead(screen);
    const tierSel = el('opGiftTier');
    const periodWrap = el('opGiftPeriodWrap');
    const vipBox = el('opGiftVip');
    const customWrap = el('opGiftCustomWrap');
    const syncForm = () => {
      periodWrap.hidden = !MONTHLY.includes(tierSel.value);
      customWrap.hidden = !vipBox.checked;
    };
    tierSel.onchange = syncForm;
    vipBox.onchange = syncForm;
    syncForm();
    el('opGiftCreate').onclick = async () => {
      const btn = el('opGiftCreate');
      const msg = el('opGiftMsg');
      if (btn.disabled) return;
      btn.disabled = true;
      msg.className = 'asfop-msg';
      msg.textContent = '발급 중입니다…';
      try {
        const payload = {
          count: Math.max(1, Number(el('opGiftCount').value || 1)),
          tier: tierSel.value,
          isVipReferral: vipBox.checked,
          customReferralCode: vipBox.checked ? String(el('opGiftCustom').value || '').trim().toUpperCase() : '',
        };
        if (MONTHLY.includes(tierSel.value)) payload.months = el('opGiftPeriod').value;
        const data = await api('generateAssifitPurchaseCodes', payload);
        const codes = data.codes || [];
        const label = TIER_LABEL[payload.tier] + (payload.tier === 'basic' ? '' : ' · ' + (payload.months === 'lifetime' ? '평생' : payload.months + '개월'));
        el('opGiftCodes').innerHTML = '<div class="asfop-sect" style="margin-top:10px">방금 발급: ' + esc(label) + '</div>' + codes.map(code =>
          '<div class="asfop-code"><div><code>' + esc(code) + '</code><small>' + esc(label) + (payload.isVipReferral ? ' · VIP' : '') + '</small></div><button type="button" data-copy="' + esc(code) + '">복사</button></div>'
        ).join('');
        el('opGiftCodes').querySelectorAll('[data-copy]').forEach(b => {
          b.onclick = async () => {
            try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = '복사됨'; setTimeout(() => { b.textContent = '복사'; }, 1200); } catch (_) { window.prompt('코드를 복사해 주세요.', b.dataset.copy); }
          };
        });
        msg.className = 'asfop-msg ok';
        msg.textContent = codes.length + '개를 발급했습니다.';
        await loadGiftList();
      } catch (error) {
        msg.className = 'asfop-msg';
        msg.textContent = error.message || '선물코드를 발급하지 못했습니다.';
      } finally {
        btn.disabled = false;
      }
    };
    el('opGiftRefresh').onclick = () => loadGiftList();
    loadGiftList();
  }
  async function loadGiftList() {
    const host = el('opGiftList');
    if (!host) return;
    try {
      const data = await api('listAssifitPurchaseCodes', {});
      STATE.codes = data.items || [];
      if (!STATE.codes.length) { host.innerHTML = '<p class="asfop-empty">발급한 선물코드가 없습니다.</p>'; return; }
      host.innerHTML = STATE.codes.map(item => {
        const tier = item.tier || 'basic';
        const monthly = MONTHLY.includes(tier);
        const period = monthly ? (item.months === 'lifetime' ? '평생' : (item.months ? item.months + '개월' : '1개월')) : '기간 없음';
        const state = item.active === false ? '사용됨' : '미사용';
        const device = item.deviceCount ? ' · 기기 ' + item.deviceCount + '/' + (item.maxDevices || 2) : '';
        return '<div class="asfop-code"><div><code>' + esc(item.code) + '</code><small>' + esc(TIER_LABEL[tier] || tier) + ' · ' + esc(period) + ' · ' + state + device + (item.isVipReferral ? ' · VIP' : '') + (item.recipientName ? ' · ' + esc(item.recipientName) : '') + '</small></div><button type="button" data-copy="' + esc(item.code) + '">복사</button></div>';
      }).join('');
      host.querySelectorAll('[data-copy]').forEach(b => {
        b.onclick = async () => {
          try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = '복사됨'; setTimeout(() => { b.textContent = '복사'; }, 1200); } catch (_) { window.prompt('코드를 복사해 주세요.', b.dataset.copy); }
        };
      });
    } catch (error) {
      host.innerHTML = '<p class="asfop-empty">' + esc(error.message || '선물코드 목록을 불러오지 못했습니다.') + '</p>';
    }
  }

  /* ---------- 3) VIP 초대 관리 ---------- */
  function renderVip(inner, screen) {
    inner.innerHTML = screenHead('VIP 초대 관리', 'VIP 원장님의 초대 현황과 결제 금액의 15% 현금 정산을 관리합니다. 계좌이체를 마친 뒤 지급 완료로 바꿔 주세요.') +
      '<div class="asfop-card asfop-form">' +
      '<label>VIP 전용 초대코드<input id="opVipCode" maxlength="12" placeholder="예: SURI" autocapitalize="characters"></label>' +
      '<div class="row"><label>등급<select id="opVipTier"><option value="basic">베이직</option><option value="standard">스탠다드</option><option value="premium">프리미엄</option><option value="max">맥스</option></select></label>' +
      '<label id="opVipPeriodWrap">이용 기간<select id="opVipPeriod">' + PERIODS.map(([v, l]) => '<option value="' + v + '">' + l + '</option>').join('') + '</select></label></div>' +
      '<button type="button" class="asfop-btn wide" id="opVipCreate">VIP 선물코드 + 전용 초대코드 발급</button>' +
      '<p class="asfop-msg" id="opVipMsg"></p><div id="opVipCreated"></div></div>' +
      '<div class="asfop-sect">VIP 정산 현황<button type="button" class="asfop-mini" id="opVipRefresh">새로고침</button></div>' +
      '<div id="opVipStats"></div><div id="opVipList"><p class="asfop-empty">불러오는 중입니다…</p></div>' +
      '<div class="asfop-sect">일반 구매자 적립 현황</div><div id="opStdStats"></div><div id="opStdList"><p class="asfop-empty">불러오는 중입니다…</p></div>';
    bindHead(screen);
    const tierSel = el('opVipTier');
    const periodWrap = el('opVipPeriodWrap');
    const sync = () => { periodWrap.hidden = !MONTHLY.includes(tierSel.value); };
    tierSel.onchange = sync; sync();
    el('opVipCreate').onclick = async () => {
      const btn = el('opVipCreate'), msg = el('opVipMsg');
      if (btn.disabled) return;
      btn.disabled = true;
      msg.className = 'asfop-msg';
      msg.textContent = '발급 중입니다…';
      try {
        const custom = String(el('opVipCode').value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (custom.length < 2) throw new Error('전용 초대코드를 영문·숫자 2자 이상으로 입력해 주세요.');
        const payload = { count: 1, tier: tierSel.value, isVipReferral: true, customReferralCode: custom };
        if (MONTHLY.includes(tierSel.value)) payload.months = el('opVipPeriod').value;
        const data = await api('generateAssifitPurchaseCodes', payload);
        const code = (data.codes || [])[0] || '';
        el('opVipCreated').innerHTML = '<div class="asfop-code"><div><code>' + esc(code) + '</code><small>VIP · ' + esc(TIER_LABEL[payload.tier]) + (MONTHLY.includes(payload.tier) ? ' · ' + esc(payload.months === 'lifetime' ? '평생' : payload.months + '개월') : '') + ' · 초대코드 ' + esc(custom) + '</small></div><button type="button" data-copy="' + esc(code) + '">복사</button></div>';
        const copy = el('opVipCreated').querySelector('[data-copy]');
        copy.onclick = async () => { try { await navigator.clipboard.writeText(code); copy.textContent = '복사됨'; } catch (_) { window.prompt('코드를 복사해 주세요.', code); } };
        msg.className = 'asfop-msg ok';
        msg.textContent = 'VIP 선물코드를 발급했습니다.';
        await loadVip();
      } catch (error) {
        msg.className = 'asfop-msg';
        msg.textContent = error.message || 'VIP 선물코드를 발급하지 못했습니다.';
      } finally {
        btn.disabled = false;
      }
    };
    el('opVipRefresh').onclick = () => loadVip();
    loadVip();
  }
  async function loadVip() {
    const host = el('opVipList');
    const stats = el('opVipStats');
    const stdHost = el('opStdList');
    const stdStats = el('opStdStats');
    if (!host) return;
    try {
      const data = await api('listAssifitReferrals', {});
      const items = (data.items || []).filter(x => x.referrerTier === 'vip');
      const stdItems = (data.items || []).filter(x => x.referrerTier !== 'vip');
      STATE.referrals = items;
      const totals = data.totals || {};
      if (stats) {
        stats.innerHTML = '<div class="asfop-stats"><div class="asfop-stat"><span>정산 대기</span><b>' + won(totals.pending) + '원</b></div><div class="asfop-stat"><span>정산 확정</span><b>' + won(totals.confirmed) + '원</b></div><div class="asfop-stat"><span>지급 완료</span><b>' + won(totals.paid) + '원</b></div></div>';
      }
      const s = data.standardTotals || {};
      if (stdStats) stdStats.innerHTML = '<div class="asfop-stats"><div class="asfop-stat"><span>적립 대기</span><b>' + won(s.pending) + '원</b></div><div class="asfop-stat"><span>적립 확정</span><b>' + won(s.confirmed) + '원</b></div><div class="asfop-stat"><span>지급 완료</span><b>' + won(s.paid) + '원</b></div></div>';
      if (stdHost) stdHost.innerHTML = stdItems.length ? stdItems.map(x =>
        '<div class="asfop-card"><div class="top"><div class="who"><b>' + esc(x.buyerName || '이름 없음') + ' ← ' + esc(x.referrerCode || '') + '</b><small>' + esc(x.at) + ' · 결제 ' + won(x.paidAmount) + '원</small></div><span class="asfop-tag">' + esc(x.statusLabel) + '</span></div><div class="asfop-meta">적립 <b>' + won(x.rewardAmount) + '원</b></div></div>'
      ).join('') : '<p class="asfop-empty">일반 구매자 초대 적립 내역이 없습니다.</p>';
      if (!items.length) { host.innerHTML = '<p class="asfop-empty">VIP 초대로 발생한 정산 내역이 없습니다.</p>'; return; }
      host.innerHTML = items.map(x =>
        '<div class="asfop-card"><div class="top"><div class="who"><b>' + esc(x.buyerName || '이름 없음') + ' → ' + esc(x.referrerName || x.referrerCode || '') + '</b><small>' + esc(x.at) + ' · 결제 ' + won(x.paidAmount) + '원 · 초대코드 ' + esc(x.referrerCode) + '</small></div><span class="asfop-tag vip">' + esc(x.statusLabel) + '</span></div>' +
        '<div class="asfop-meta">정산 금액 <b>' + won(x.rewardAmount) + '원</b>' + (x.account ? ' · 계좌 ' + esc(x.account.bank) + ' ' + esc(x.account.accountNumber) + ' (' + esc(x.account.holder) + ')' : ' · 계좌 미등록') + '</div>' +
        (x.status !== 'paid' ? '<div class="asfop-edit"><button type="button" data-pay="' + esc(x.id) + '">정산 완료 처리</button></div>' : '') +
        '</div>'
      ).join('');
      host.querySelectorAll('[data-pay]').forEach(btn => {
        btn.onclick = async () => {
          if (!window.confirm('계좌이체를 마쳤다면 지급 완료로 바꿔 주세요. 이 건을 지급 완료로 바꿀까요?')) return;
          btn.disabled = true;
          try {
            await api('markAssifitReferralPaid', { ids: [btn.dataset.pay] });
            await loadVip();
          } catch (error) {
            window.alert(error.message || '상태를 바꾸지 못했습니다.');
            btn.disabled = false;
          }
        };
      });
    } catch (error) {
      host.innerHTML = '<p class="asfop-empty">' + esc(error.message || 'VIP 초대 내역을 불러오지 못했습니다.') + '</p>';
    }
  }

  /* ---------- 4) 게시판 · 문의 관리 ---------- */
  function fmtDate(v) { return v ? String(v).replace('T', ' ').slice(0, 16) : '-'; }
  function inqStatusOf(item) { return item.status === 'resolved' ? 'resolved' : 'pending'; }
  function inqCatOf(item) { const key = String(item.category || 'etc'); return INQ_CATEGORIES.some(c => c[0] === key) ? key : 'etc'; }

  function renderPayments(inner, screen) {
    inner.innerHTML = screenHead('게시판 · 문의 관리', '고객 문의를 답변 대기·카테고리별로 모아 봅니다. 답변을 저장하면 그 글이 답변 완료로 바뀌고, 아래에서 결제 내역도 함께 봅니다.') +
      '<div class="asfop-sect">고객 문의<button type="button" class="asfop-mini" id="opInqRefresh">새로고침</button></div>' +
      '<div class="asfop-tabs" id="opInqStatusTabs"></div>' +
      '<div class="asfop-chips" id="opInqCatChips"></div>' +
      '<div id="opInqList"><p class="asfop-empty">불러오는 중입니다…</p></div>' +
      '<div class="asfop-sect">결제 내역<button type="button" class="asfop-mini" id="opPayRefresh">새로고침</button></div>' +
      '<div id="opPayStats"></div><div id="opPayList"><p class="asfop-empty">불러오는 중입니다…</p></div>';
    bindHead(screen);
    el('opPayRefresh').onclick = () => loadPayments();
    el('opInqRefresh').onclick = () => loadInquiries(true);
    loadInquiries();
    loadPayments();
  }

  function inqStatusRows() {
    const cat = STATE.inqCategory;
    return STATE.inquiries.filter(x => cat === 'all' || inqCatOf(x) === cat);
  }
  function inqRows() {
    const cat = STATE.inqCategory, status = STATE.inqStatus;
    return STATE.inquiries.filter(x =>
      (cat === 'all' || inqCatOf(x) === cat) &&
      (status === 'all' || inqStatusOf(x) === status)
    );
  }
  function renderInqFilters() {
    const tabs = el('opInqStatusTabs');
    const chips = el('opInqCatChips');
    if (!tabs || !chips) return;
    const inCat = inqStatusRows();
    const pending = inCat.filter(x => inqStatusOf(x) === 'pending').length;
    const statusList = [['pending', '답변 대기', pending], ['resolved', '답변 완료', inCat.length - pending], ['all', '전체', inCat.length]];
    tabs.innerHTML = statusList.map(([key, label, count]) =>
      '<button type="button" data-inq-status="' + key + '" aria-pressed="' + (STATE.inqStatus === key) + '">' + label + '<i>' + count + '</i></button>'
    ).join('');
    tabs.querySelectorAll('[data-inq-status]').forEach(btn => {
      btn.onclick = () => { STATE.inqStatus = btn.dataset.inqStatus; renderInqFilters(); renderInqRows(); };
    });
    const all = STATE.inquiries;
    const catList = [['all', '전체', all.length]].concat(INQ_CATEGORIES.map(([key, label]) =>
      [key, label, all.filter(x => inqCatOf(x) === key).length]
    ));
    chips.innerHTML = catList.map(([key, label, count]) =>
      '<button type="button" data-inq-cat="' + key + '" aria-pressed="' + (STATE.inqCategory === key) + '">' + label + '<i>' + count + '</i></button>'
    ).join('');
    chips.querySelectorAll('[data-inq-cat]').forEach(btn => {
      btn.onclick = () => { STATE.inqCategory = btn.dataset.inqCat; renderInqFilters(); renderInqRows(); };
    });
  }

  function inqCard(item) {
    const cat = inqCatOf(item);
    const done = item.status === 'resolved';
    const answer = String(item.answer || item.memo || '').trim();
    return '<div class="asfop-card asfop-inq" data-inq-card="' + esc(item.id) + '">' +
      '<div class="top"><div class="who"><b><span class="asfop-cat ' + cat + '">' + esc(inqCategoryLabel(cat)) + '</span>' + esc(item.title || '(제목 없음)') + '</b>' +
      '<small>' + esc(item.email || '이메일 미입력') + ' · ' + esc(fmtDate(item.createdAt)) + '</small></div>' +
      '<span class="asfop-tag ' + (done ? 'standard' : 'max') + '">' + (done ? '답변 완료' : '답변 대기') + '</span></div>' +
      '<div class="body">' + esc(item.content || '') + '</div>' +
      (answer ? '<div class="asfop-answer"><b>운영자 답변' + (item.answeredAt ? ' · ' + esc(fmtDate(item.answeredAt)) : '') + '</b>' + esc(answer) + '</div>' : '') +
      '<div class="acts">' +
      '<button type="button" class="primary" data-write>' + (answer ? '답변 수정' : '답변 쓰기') + '</button>' +
      (done ? '<button type="button" data-reopen>답변 대기로</button>' : '') +
      '</div>' +
      '<div class="write"><textarea data-answer placeholder="고객에게 보일 답변을 적어 주세요. 저장하면 답변 완료로 바뀝니다.">' + esc(answer) + '</textarea>' +
      '<div class="send"><button type="button" data-save>답변 저장 · 완료 처리</button><button type="button" class="gray" data-cancel>닫기</button></div>' +
      '<p class="asfop-msg" data-msg></p></div>' +
      '</div>';
  }

  function renderInqRows() {
    const host = el('opInqList');
    if (!host) return;
    const rows = inqRows();
    if (!STATE.inquiries.length) { host.innerHTML = '<p class="asfop-empty">문의가 없습니다.</p>'; return; }
    if (!rows.length) {
      host.innerHTML = '<p class="asfop-empty">' + (STATE.inqStatus === 'pending' ? '답변 대기 중인 문의가 없습니다.' : '이 조건에 맞는 문의가 없습니다.') + '</p>';
      return;
    }
    host.innerHTML = rows.map(inqCard).join('');
    host.querySelectorAll('[data-inq-card]').forEach(card => {
      const id = card.dataset.inqCard;
      const write = card.querySelector('.write');
      const ta = card.querySelector('[data-answer]');
      const msg = card.querySelector('[data-msg]');
      const writeBtn = card.querySelector('[data-write]');
      const saveBtn = card.querySelector('[data-save]');
      const cancelBtn = card.querySelector('[data-cancel]');
      const reopenBtn = card.querySelector('[data-reopen]');
      if (writeBtn) writeBtn.onclick = () => {
        write.classList.toggle('open');
        if (write.classList.contains('open')) { try { ta.focus(); } catch (_) {} }
      };
      if (cancelBtn) cancelBtn.onclick = () => { write.classList.remove('open'); msg.textContent = ''; };
      if (saveBtn) saveBtn.onclick = async () => {
        if (saveBtn.disabled) return;
        const text = String(ta.value || '').trim();
        if (text.length < 2) { msg.className = 'asfop-msg'; msg.textContent = '답변을 2자 이상 적어 주세요.'; try { ta.focus(); } catch (_) {} return; }
        saveBtn.disabled = true;
        msg.className = 'asfop-msg';
        msg.textContent = '저장 중입니다…';
        try {
          await api('updateAssifitInquiryStatus', { id, status: 'resolved', answer: text, memo: text.slice(0, 1000) });
          const item = STATE.inquiries.find(x => x.id === id);
          if (item) { item.status = 'resolved'; item.answer = text; item.answeredAt = new Date().toISOString(); }
          renderInqFilters();
          renderInqRows();
        } catch (error) {
          msg.textContent = error.message || '답변을 저장하지 못했습니다.';
          saveBtn.disabled = false;
        }
      };
      if (reopenBtn) reopenBtn.onclick = async () => {
        if (!window.confirm('답변을 고객에게 보이지 않고 다시 답변 대기로 돌릴까요? (적어 둔 답변 내용은 남습니다)')) return;
        reopenBtn.disabled = true;
        try {
          await api('updateAssifitInquiryStatus', { id, status: 'new' });
          const item = STATE.inquiries.find(x => x.id === id);
          if (item) { item.status = 'new'; }
          renderInqFilters();
          renderInqRows();
        } catch (error) {
          window.alert(error.message || '상태를 바꾸지 못했습니다.');
          reopenBtn.disabled = false;
        }
      };
    });
  }

  async function loadPayments() {
    const host = el('opPayList'), stats = el('opPayStats');
    if (!host) return;
    try {
      const data = await api('listAssifitOrders', { limit: 100 });
      const items = data.items || [];
      const totals = data.totals || {};
      if (stats) stats.innerHTML = '<div class="asfop-stats"><div class="asfop-stat"><span>결제 완료</span><b>' + won(totals.paid) + '원</b></div><div class="asfop-stat"><span>건수</span><b>' + won(totals.count) + '건</b></div><div class="asfop-stat"><span>결제 대기</span><b>' + won(totals.pending) + '건</b></div></div>';
      if (!items.length) { host.innerHTML = '<p class="asfop-empty">결제 내역이 없습니다.</p>'; return; }
      host.innerHTML = items.map(x =>
        '<div class="asfop-card"><div class="top"><div class="who"><b>' + esc(x.name || x.email || x.paymentId) + '</b><small>' + esc(x.email || '') + ' · ' + esc(x.at) + '</small></div><span class="asfop-tag ' + (x.status === 'paid' ? 'standard' : 'none') + '">' + (x.status === 'paid' ? '결제 완료' : (x.status === 'pending' ? '결제 대기' : esc(x.status))) + '</span></div>' +
        '<div class="asfop-meta">' + won(x.amount) + '원 · ' + (x.kind === 'tier' ? esc(TIER_LABEL[x.tier] || x.tier) + ' 월 구독' : '베이직 이용권') + (x.referralCode ? ' · 초대 ' + esc(x.referralCode) : '') + '</div></div>'
      ).join('');
    } catch (error) {
      host.innerHTML = '<p class="asfop-empty">' + esc(error.message || '결제 내역을 불러오지 못했습니다.') + '</p>';
    }
  }

  async function loadInquiries(manual) {
    const host = el('opInqList');
    if (!host) return;
    if (manual) host.innerHTML = '<p class="asfop-empty">불러오는 중입니다…</p>';
    try {
      const data = await api('listAssifitInquiries', { limit: 200 });
      STATE.inquiries = data.items || [];
      STATE.inqLoaded = true;
      STATE.inqPending = STATE.inquiries.filter(x => inqStatusOf(x) === 'pending').length;
      renderInqFilters();
      renderInqRows();
    } catch (error) {
      host.innerHTML = '<p class="asfop-empty">' + esc(error.message || '문의를 불러오지 못했습니다.') + '</p>';
    }
  }

  window.assifitOperatorConsole = { open, close, showScreen, goHome };
})();
