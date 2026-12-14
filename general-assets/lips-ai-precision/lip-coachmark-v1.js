/* 입술 화면 첫 진입 인터랙티브 깜빡이 코치마크 (5단계) + 다시 보기(?)
 * 눈썹 화면(20-7/brow-coachmark-v212.js)과 같은 방식: 화면을 가리는 모달이 아니라
 * 실제 버튼 위에 동그란 펄스 링 + 말풍선을 띄운다. 링·말풍선은 pointer-events:none 이라
 * 안내를 보면서도 그 아래 버튼을 바로 누를 수 있다.
 * 1단계 내 팔레트 만들기 → 2단계 사진 불러오기 → 3단계 입술 컬러 → 4단계 진하기·입술 영역 다듬기 → 5단계 상담 확정.
 * 1단계는 팔레트 만들기 창이 열리거나 '다음'을 누르면 2단계로, 2단계는 사진이 불러와지는 즉시 3단계로,
 * 3단계는 컬러를 고르는 즉시 4단계로 넘어간다.
 * '건너뛰기'·마지막 '확인' 뒤에도 헤더 오른쪽 ? 버튼으로 언제든 다시 볼 수 있다. */
(function () {
  'use strict';
  if (window.__suriLipCoachV3) return;
  window.__suriLipCoachV3 = 1;

  var KEY = 'suri.L1.lipCoach.v3';
  var PALETTE_KEY = 'suri.L1.myPalette.v1';
  var doc = document;

  function read() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function markDone() { try { localStorage.setItem(KEY, 'done'); } catch (e) {} }
  function markUnseen() { try { localStorage.removeItem(KEY); } catch (e) {} }
  function seenBefore() { return read() === 'done'; }

  var KO = {
    one: '먼저 내가 쓰는 색소로 내 팔레트를 만들어 주세요',
    two: '여기를 눌러 사진을 불러오세요',
    three: '원하는 입술 컬러를 눌러 시술 후 느낌을 비교해 보세요',
    tipThree: '💡 탭을 길게 누르면 세부 그라데이션 옵션이 열려요',
    four: '진하기로 농도를 맞추고, 입술 영역을 다듬어 보세요',
    five: '상담 확정을 누르면 오늘 시술 내용이 기록지로 저장돼요',
    skip: '건너뛰기',
    next: '다음',
    ok: '확인',
    help: '사용법 다시 보기'
  };

  function t(k) {
    try { return (window.assifitI18n && window.assifitI18n.t) ? window.assifitI18n.t(k) : k; } catch (e) { return k; }
  }

  var el, ring, bubble, textEl, hintEl, skipBtn, nextBtn, dotsBox, helpBtn;
  var step = 0, visible = false, ticker = 0, booted = false;

  function rectOf(sel) {
    var n = doc.querySelector(sel);
    if (!n) return null;
    if (n.hidden) return null;
    var cs = getComputedStyle(n);
    if (cs.visibility === 'hidden' || cs.display === 'none') return null;
    var r = n.getBoundingClientRect();
    if (r.width < 3 || r.height < 3) return null;
    return r;
  }

  function unionOf(sel) {
    var list = doc.querySelectorAll(sel), box = null;
    for (var i = 0; i < list.length; i++) {
      var n = list[i];
      if (n.hidden || getComputedStyle(n).visibility === 'hidden') continue;
      var r = n.getBoundingClientRect();
      if (r.width < 3 || r.height < 3) continue;
      box = box ? {
        left: Math.min(box.left, r.left), top: Math.min(box.top, r.top),
        right: Math.max(box.right, r.right), bottom: Math.max(box.bottom, r.bottom)
      } : { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    }
    if (!box) return null;
    box.width = box.right - box.left; box.height = box.bottom - box.top;
    return box;
  }

  function photoReady() {
    var p = doc.getElementById('photo');
    if (!p || !p.src || !p.naturalWidth) return false;
    return getComputedStyle(p).display !== 'none';
  }

  /* 내 팔레트에 담아 둔 색소가 있는지 (없으면 1단계부터 안내한다) */
  function paletteReady() {
    try {
      var raw = localStorage.getItem(PALETTE_KEY);
      if (!raw) return false;
      var list = JSON.parse(raw);
      return !!(list && list.length);
    } catch (e) { return false; }
  }

  function paletteBuilderOpen() {
    var n = doc.getElementById('paletteBuilder');
    if (!n || n.hidden) return false;
    return n.getBoundingClientRect().height > 2;
  }

  function colorPanelOpen() {
    var cp = doc.getElementById('color-panel');
    return !!(cp && !cp.hidden && cp.getBoundingClientRect().height > 8);
  }

  /* 카메라·팔레트 만들기·블랜딩·경계 조정처럼 화면을 덜는 중에는 안내를 잠시 감춘다 */
  function busy() {
    var app = doc.querySelector('main.app');
    if (app && (app.classList.contains('boundary-edit') || app.classList.contains('lip-erasing'))) return true;
    var cam = doc.getElementById('camview');
    if (cam && cam.classList.contains('show')) return true;
    var ids = ['#picker', '#paletteBuilder', '#customMaker', '#lipBlendDialog'];
    for (var i = 0; i < ids.length; i++) {
      var n = doc.querySelector(ids[i]);
      if (!n || n.hidden) continue;
      if (n.getBoundingClientRect().height > 2) return true;
    }
    return false;
  }

  /* 하단 '상담 확정' 버튼 — consult-history.js가 저장 아이콘 바로 앞에 넣는다 */
  function consultButton() {
    var save = doc.getElementById('save');
    var p = save && save.previousElementSibling;
    return (p && p.tagName === 'BUTTON') ? p : null;
  }

  /* 말풍선을 이 요소들 아래로 내려서 버튼·슬라이더를 가리지 않게 한다 */
  var TOP_CLEAR = ['.tabs', '#color-panel', '#lipPhotoControls'];

  var STEPS = {
    1: { key: 'one', target: function () { return rectOf('#openPalette') || rectOf('.palette-tools'); }, above: true, confirm: false, next: true },
    2: { key: 'two', target: function () { return unionOf('#camera,#upload'); }, keepBelow: TOP_CLEAR, confirm: false, next: false },
    3: { key: 'three', hint: 'tipThree', target: function () { return colorPanelOpen() ? rectOf('#colors') : rectOf('.tabs'); }, padBottom: -6, radius: 20, keepBelow: TOP_CLEAR, confirm: false, next: true },
    4: { key: 'four', target: function () { return rectOf('#boundaryToggle') || rectOf('#boundaryTools'); }, above: true, padBottom: -4, clear: ['#lipDetection'], confirm: false, next: true },
    5: { key: 'five', target: function () { var b = consultButton(); return b ? b.getBoundingClientRect() : null; }, keepBelow: TOP_CLEAR, confirm: true, next: false }
  };

  /* ---------------------------------------------------------------- style */
  var CSS = [
    '#suriCoach{position:fixed;left:0;top:0;width:100%;height:0;z-index:2147483645;pointer-events:none;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif}',
    '#suriCoach[hidden]{display:none!important}',
    '#suriCoach .sc-ring{position:fixed;border-radius:999px;border:2px solid #F06292;box-shadow:0 0 0 3px rgba(240,98,146,.20),0 0 16px rgba(240,98,146,.45);pointer-events:none;animation:suriLipCoachPulse 1.5s ease-in-out infinite;transition:left .18s ease,top .18s ease,width .18s ease,height .18s ease;box-sizing:border-box}',
    '#suriCoach .sc-ring:after{content:"";position:absolute;inset:-9px;border-radius:999px;border:2px solid rgba(240,98,146,.42);animation:suriLipCoachPulse2 1.5s ease-in-out infinite}',
    '#suriCoach .sc-ring[data-r="20"],#suriCoach .sc-ring[data-r="20"]:after{border-radius:20px}',
    '@keyframes suriLipCoachPulse{0%,100%{opacity:1;box-shadow:0 0 0 3px rgba(240,98,146,.20),0 0 14px rgba(240,98,146,.35)}50%{opacity:.75;box-shadow:0 0 0 7px rgba(240,98,146,.10),0 0 22px rgba(240,98,146,.55)}}',
    '@keyframes suriLipCoachPulse2{0%{transform:scale(.96);opacity:.9}70%{transform:scale(1.12);opacity:0}100%{transform:scale(1.12);opacity:0}}',
    '@media (prefers-reduced-motion: reduce){#suriCoach .sc-ring,#suriCoach .sc-ring:after{animation:none!important}}',
    '#suriCoach .sc-bubble{position:fixed;max-width:min(272px,calc(100vw - 24px));background:#fff;color:#4a2f3b;border-radius:14px;padding:10px 12px 9px;box-shadow:0 10px 30px rgba(60,20,35,.22),0 1px 0 rgba(0,0,0,.04);pointer-events:none;box-sizing:border-box;animation:suriLipCoachIn .22s ease-out}',
    '@keyframes suriLipCoachIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}',
    '#suriCoach .sc-bubble:before{content:"";position:absolute;left:var(--ax,50%);width:12px;height:12px;background:inherit;transform:translateX(-50%) rotate(45deg);border-radius:2px}',
    '#suriCoach .sc-bubble[data-arrow="up"]:before{top:-5px;box-shadow:-1px -1px 0 rgba(0,0,0,.05)}',
    '#suriCoach .sc-bubble[data-arrow="down"]:before{bottom:-5px;box-shadow:1px 1px 0 rgba(0,0,0,.05)}',
    '#suriCoach .sc-text{margin:0;font-size:12.5px;line-height:1.5;letter-spacing:-.2px;word-break:keep-all;padding-right:2px}',
    '#suriCoach .sc-hint{margin:4px 0 0;font-size:11.5px;line-height:1.45;letter-spacing:-.2px;word-break:keep-all;color:#b06a86}',
    '#suriCoach .sc-hint[hidden]{display:none!important}',
    'html.suri-theme-dark #suriCoach .sc-hint{color:#E6A8C2}',
    '#suriCoach .sc-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:7px}',
    '#suriCoach .sc-dots{display:flex;gap:4px;align-items:center}',
    '#suriCoach .sc-dots i{width:5px;height:5px;border-radius:50%;background:#eed7e0;display:block}',
    '#suriCoach .sc-dots i.on{background:#F06292;width:6px;height:6px}',
    '#suriCoach .sc-btn{pointer-events:auto;border:0;border-radius:11px;padding:0 11px;height:28px;font:700 11.5px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;touch-action:manipulation;cursor:pointer}',
    '#suriCoach .sc-skip{background:transparent;color:#a08d97;padding:0 4px;font-weight:600}',
    '#suriCoach .sc-next{background:#F06292;color:#fff;box-shadow:0 2px 8px rgba(240,98,146,.35)}',
    'html.suri-theme-dark #suriCoach .sc-bubble{background:#1C1C1E;color:#EDEDEF;box-shadow:0 10px 30px rgba(0,0,0,.8),0 0 0 1px rgba(255,255,255,.09)}',
    'html.suri-theme-dark #suriCoach .sc-skip{color:#A0A6B0}',
    'html.suri-theme-dark #suriCoach .sc-dots i{background:#3A3A3E}',
    'html.suri-theme-dark #suriCoach .sc-dots i.on{background:#F06292}',
    /* 헤더 ? 다시 보기 버튼 */
    '#suriCoachHelp{width:26px!important;height:26px!important;min-width:26px!important;max-width:26px!important;flex:0 0 auto!important;margin:0!important;padding:0!important;border-radius:999px!important;border:1px solid #f4d5e1!important;background:#fff0f5!important;color:#d1749a!important;display:grid!important;place-items:center!important;align-self:center!important;box-shadow:none!important;font:700 13px/1 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif!important;-webkit-appearance:none!important;appearance:none!important;touch-action:manipulation!important;cursor:pointer!important;z-index:41!important}',
    '#suriCoachHelp:active{background:#fce4ee!important}',
    'html.suri-theme-dark #suriCoachHelp{background:#1C1C1E!important;border:1px solid rgba(255,255,255,.14)!important;color:#EDEDEF!important}',
    'html.suri-theme-dark #suriCoachHelp:active{background:#26262A!important}',
    /* 좁은 화면에서 ? 버튼이 헤더 밖으로 밀리지 않게 */
    '@media (max-width:360px){html header{gap:6px!important}html #suriCoachHelp{width:22px!important;min-width:22px!important;max-width:22px!important;height:22px!important;font-size:11px!important;margin-left:-2px!important}}'
  ].join('\n');

  function injectStyle() {
    if (doc.getElementById('suriLipCoachStyle')) return;
    var s = doc.createElement('style');
    s.id = 'suriLipCoachStyle';
    s.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(s);
  }

  function labelHelp() {
    if (!helpBtn) return;
    helpBtn.setAttribute('aria-label', t(KO.help));
    helpBtn.setAttribute('title', t(KO.help));
  }

  function buildHelp() {
    if (helpBtn && doc.body.contains(helpBtn)) return;
    var head = doc.querySelector('main.app>header') || doc.querySelector('header');
    if (!head) return;
    if (doc.getElementById('suriCoachHelp')) { helpBtn = doc.getElementById('suriCoachHelp'); labelHelp(); return; }
    helpBtn = doc.createElement('button');
    helpBtn.type = 'button';
    helpBtn.id = 'suriCoachHelp';
    helpBtn.textContent = '?';
    helpBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      restart();
    });
    labelHelp();
    var save = doc.getElementById('save');
    if (save && save.parentNode === head) head.insertBefore(helpBtn, save.nextSibling);
    else head.appendChild(helpBtn);
  }

  function build() {
    injectStyle();
    el = doc.createElement('div');
    el.id = 'suriCoach';
    el.hidden = true;
    ring = doc.createElement('div');
    ring.className = 'sc-ring';
    bubble = doc.createElement('div');
    bubble.className = 'sc-bubble';
    bubble.setAttribute('role', 'status');
    bubble.innerHTML = '<p class="sc-text"></p><p class="sc-hint" hidden></p><div class="sc-foot"><span class="sc-dots"><i></i><i></i><i></i><i></i><i></i></span><span class="sc-actions"><button type="button" class="sc-btn sc-skip"></button><button type="button" class="sc-btn sc-next" hidden></button></span></div>';
    el.appendChild(ring);
    el.appendChild(bubble);
    doc.body.appendChild(el);
    textEl = bubble.querySelector('.sc-text');
    hintEl = bubble.querySelector('.sc-hint');
    dotsBox = bubble.querySelector('.sc-dots');
    skipBtn = bubble.querySelector('.sc-skip');
    nextBtn = bubble.querySelector('.sc-next');
    skipBtn.textContent = t(KO.skip);
    skipBtn.setAttribute('aria-label', t(KO.skip));
    skipBtn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); finish(); });
    nextBtn.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var s = STEPS[step];
      if (!s) return;
      if (s.confirm) finish();
      else advance();
    });
  }

  function place() {
    if (!visible || !el) return;
    var s = STEPS[step];
    if (!s) return;
    if (busy()) { el.style.visibility = 'hidden'; ring.style.display = 'none'; return; }
    el.style.visibility = '';

    var r = s.target();
    var vw = window.innerWidth || 390, vh = window.innerHeight || 844;
    var bw = bubble.offsetWidth || 240, bh = bubble.offsetHeight || 70;

    if (!r) {
      ring.style.display = 'none';
      bubble.style.left = Math.max(8, Math.round(vw / 2 - bw / 2)) + 'px';
      bubble.style.top = Math.round(vh * 0.34) + 'px';
      bubble.dataset.arrow = 'down';
      bubble.style.setProperty('--ax', Math.round(bw / 2) + 'px');
      return;
    }

    ring.style.display = 'block';
    ring.dataset.r = s.radius ? String(s.radius) : '';
    var pad = 9;
    var padB = (typeof s.padBottom === 'number') ? s.padBottom : pad;
    var rl = Math.max(2, r.left - pad), rt = Math.max(2, r.top - pad);
    var rr = Math.min(vw - 2, r.left + r.width + pad), rb = Math.min(vh - 2, r.top + r.height + padB);
    var rw = Math.max(12, rr - rl), rh = Math.max(12, rb - rt);
    ring.style.left = Math.round(rl) + 'px';
    ring.style.top = Math.round(rt) + 'px';
    ring.style.width = Math.round(rw) + 'px';
    ring.style.height = Math.round(rh) + 'px';

    var gap = 14;
    var below = s.above ? false : ((r.bottom + gap + bh + 10) < vh);
    var top;
    if (below) {
      top = r.bottom + gap;
    } else {
      top = r.top - gap - bh;
    }
    /* 헤더를 가리키는 단계는 말풍선을 탭 줄·컬러 창 아래로 내려 버튼을 가리지 않게 */
    if (s.keepBelow) {
      for (var k = 0; k < s.keepBelow.length; k++) {
        var kb = rectOf(s.keepBelow[k]);
        if (kb && top < kb.bottom + 6) top = kb.bottom + 6;
      }
    }
    /* 상태 줄 같은 것은 말풍선이 덮지 않게 */
    if (s.clear) {
      for (var j = 0; j < s.clear.length; j++) {
        var cr = rectOf(s.clear[j]);
        if (cr && cr.top > 0 && top + bh > cr.top - 6) top = cr.top - 6 - bh;
      }
    }
    var bc = doc.querySelector('.palette-tools');
    var bcTop = bc ? bc.getBoundingClientRect().top : 0;
    if (bcTop > 0 && top + bh > bcTop - 6) top = bcTop - 6 - bh;
    if (top < 8) top = 8;
    if (top + bh > vh - 8) top = vh - 8 - bh;
    var left = r.left + r.width / 2 - bw / 2;
    left = Math.max(8, Math.min(vw - bw - 8, left));
    bubble.style.left = Math.round(left) + 'px';
    bubble.style.top = Math.round(top) + 'px';
    bubble.dataset.arrow = below ? 'up' : 'down';
    var ax = Math.max(16, Math.min(bw - 16, (r.left + r.width / 2) - left));
    bubble.style.setProperty('--ax', Math.round(ax) + 'px');
  }

  function paintStep() {
    var s = STEPS[step];
    if (!s) return;
    textEl.textContent = t(KO[s.key]);
    var hintText = s.hint ? t(KO[s.hint]) : '';
    if (hintEl) { hintEl.textContent = hintText; hintEl.hidden = !hintText; }
    nextBtn.hidden = !(s.confirm || s.next);
    nextBtn.textContent = t(s.confirm ? KO.ok : KO.next);
    var dots = dotsBox.children;
    for (var i = 0; i < dots.length; i++) dots[i].className = (i + 1 === step) ? 'on' : '';
  }

  function show(n) {
    if (n < 1 || n > 5) return;
    if (!el) build();
    if (!helpBtn) buildHelp();
    step = n;
    visible = true;
    el.hidden = false;
    paintStep();
    place();
    if (!ticker) ticker = setInterval(place, 200);
  }

  function advance() {
    if (!visible) return;
    if (step < 5) show(step + 1);
  }

  function finish() {
    visible = false;
    step = 0;
    if (el) el.hidden = true;
    if (ticker) { clearInterval(ticker); ticker = 0; }
    markDone();
  }

  /* 다시 보기는 이미 팔레트·사진이 있어도 항상 1단계(내 팔레트 만들기)부터 */
  function restart() {
    markUnseen();
    show(1);
  }

  /* ------------------------------------------------------------ triggers */
  /* 1단계 → 2단계: 팔레트 만들기 창이 열리면 넘어간다 (적용·닫기 뒤에 2단계가 보인다) */
  function watchPalette() {
    var pb = doc.getElementById('paletteBuilder');
    if (!pb) return;
    new MutationObserver(function () {
      if (!visible || step !== 1) return;
      if (paletteBuilderOpen()) setTimeout(function () { if (visible && step === 1) show(2); }, 260);
    }).observe(pb, { attributes: true, attributeFilter: ['hidden', 'style', 'class'] });
    doc.addEventListener('click', function (e) {
      if (!visible || step !== 1 || !e.target || !e.target.closest) return;
      if (e.target.closest('#openPalette')) setTimeout(function () { if (visible && step === 1) show(2); }, 320);
    }, true);
  }

  /* 2단계 → 3단계: 사진이 불러와지면 */
  function watchPhoto() {
    var p = doc.getElementById('photo');
    if (!p || p.__suriLipCoachWatched) return;
    p.__suriLipCoachWatched = 1;
    new MutationObserver(function () {
      if (!photoReady()) return;
      if (!visible || step !== 2) return;
      setTimeout(function () {
        if (visible && step === 2 && photoReady()) show(3);
      }, 320);
    }).observe(p, { attributes: true, attributeFilter: ['src', 'style'] });
  }

  /* 3단계 → 4단계: 컬러를 고르면 */
  function watchColorPick() {
    doc.addEventListener('click', function (e) {
      if (!visible || step !== 3 || !e.target || !e.target.closest) return;
      if (!e.target.closest('#colors .swatch')) return;
      setTimeout(function () { if (visible && step === 3) show(4); }, 300);
    }, true);
  }

  function watchConsult() {
    doc.addEventListener('click', function (e) {
      if (!visible || step !== 5 || !e.target || !e.target.closest) return;
      var b = consultButton();
      if (!b || !e.target.closest('button')) return;
      if (!(b === e.target || b.contains(e.target))) return;
      setTimeout(finish, 420);
    }, true);
  }

  function watchCamera() {
    var cam = doc.getElementById('camview');
    if (!cam) return;
    new MutationObserver(function () { place(); }).observe(cam, { attributes: true, attributeFilter: ['class', 'style'] });
  }

  function boot() {
    if (booted) return;
    booted = true;
    if (doc.getElementById('dark1-lip-theme')) doc.documentElement.classList.add('suri-theme-dark');
    build();
    buildHelp();
    watchPalette();
    watchPhoto();
    watchColorPick();
    watchConsult();
    watchCamera();
    window.addEventListener('resize', place);
    window.addEventListener('orientationchange', place);
    window.addEventListener('scroll', place, true);
    doc.addEventListener('assifit:langchange', function () {
      skipBtn.textContent = t(KO.skip);
      skipBtn.setAttribute('aria-label', t(KO.skip));
      labelHelp();
      if (visible) paintStep();
      place();
    });
    /* 처음 방문이면 자동으로 시작. 팔레트·사진이 이미 있어도 항상 1단계부터 보여 준다 */
    if (seenBefore()) return;
    setTimeout(function () {
      if (!visible && !seenBefore()) show(1);
    }, 700);
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
