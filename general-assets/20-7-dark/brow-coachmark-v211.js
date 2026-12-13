/* v20.11 ── 눈썹 화면 첫 진입 인터랙티브 깜빡이 코치마크 (3단계)
 * 화면을 가리는 모달이 아니라 실제 버튼 위에 동그란 펄스 링 + 말풍선을 띄운다.
 * 1단계 사진 불러오기 → 2단계 양쪽/오른쪽/왼쪽 + 눈썹 선택 → 3단계 불러온 눈썹 편집 안내.
 * '건너뛰기' 또는 3단계 확인을 누르면 이 기기(브라우저)에서는 다시 뜨지 않는다. */
(function () {
  'use strict';
  if (window.__suriBrowCoachV211) return;
  window.__suriBrowCoachV211 = 1;

  var KEY = 'hwajang-brow-coach-v1';
  var doc = document;

  function read() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function done() { try { localStorage.setItem(KEY, 'done'); } catch (e) {} }

  /* 이미 끝낸 기기면 UI 자체를 만들지 않는다. */
  if (read() === 'done') return;

  var KO = {
    one: '여기를 눌러 사진을 불러오세요',
    two: '양쪽인지 오른쪽·왼쪽인지 선택한 뒤 원하는 눈썹을 불러와 주세요',
    three: '불러온 눈썹은 선택해 기울기와 크기를 조절할 수 있고, 작업창에서 컬러·진하기 등을 조절하세요',
    skip: '건너뛰기',
    ok: '확인'
  };

  function t(k) {
    try { return (window.assifitI18n && window.assifitI18n.t) ? window.assifitI18n.t(k) : k; } catch (e) { return k; }
  }

  var el, ring, bubble, textEl, skipBtn, nextBtn, dotsBox;
  var step = 0, visible = false, ticker = 0, booted = false;

  function rectOf(sel) {
    var n = doc.querySelector(sel);
    if (!n) return null;
    var r = n.getBoundingClientRect();
    if (r.width < 3 || r.height < 3) return null;
    if (getComputedStyle(n).visibility === 'hidden') return null;
    return r;
  }

  function unionOf(sel) {
    var list = doc.querySelectorAll(sel), box = null;
    for (var i = 0; i < list.length; i++) {
      var n = list[i];
      if (getComputedStyle(n).visibility === 'hidden') continue;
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

  function browRects() {
    var w = doc.getElementById('world');
    if (!w) return null;
    var hit = null;
    var kids = w.children;
    for (var i = 0; i < kids.length; i++) {
      var n = kids[i];
      if (!n.classList || !n.classList.contains('brow')) continue;
      var r = n.getBoundingClientRect();
      if (r.width < 3 || r.height < 3) continue;
      hit = hit ? {
        left: Math.min(hit.left, r.left), top: Math.min(hit.top, r.top),
        right: Math.max(hit.right, r.right), bottom: Math.max(hit.bottom, r.bottom)
      } : { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    }
    if (!hit) return null;
    hit.width = hit.right - hit.left; hit.height = hit.bottom - hit.top;
    return hit;
  }

  var STEPS = {
    1: { key: 'one', target: function () { return unionOf('#cam,#gallery'); }, confirm: false },
    2: { key: 'two', target: function () { return rectOf('#browPlacementControl') || rectOf('#browPlacementSide'); }, confirm: false },
    3: { key: 'three', target: function () { return browRects(); }, confirm: true }
  };

  /* ---------------------------------------------------------------- style */
  var CSS = [
    '#suriCoach{position:fixed;left:0;top:0;width:100%;height:0;z-index:2147483645;pointer-events:none;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif}',
    '#suriCoach[hidden]{display:none!important}',
    '#suriCoach .sc-ring{position:fixed;border-radius:999px;border:2px solid #F06292;box-shadow:0 0 0 3px rgba(240,98,146,.20),0 0 16px rgba(240,98,146,.45);pointer-events:none;animation:suriCoachPulse 1.5s ease-in-out infinite;transition:left .18s ease,top .18s ease,width .18s ease,height .18s ease;box-sizing:border-box}',
    '#suriCoach .sc-ring:after{content:"";position:absolute;inset:-9px;border-radius:999px;border:2px solid rgba(240,98,146,.42);animation:suriCoachPulse2 1.5s ease-in-out infinite}',
    '@keyframes suriCoachPulse{0%,100%{opacity:1;box-shadow:0 0 0 3px rgba(240,98,146,.20),0 0 14px rgba(240,98,146,.35)}50%{opacity:.75;box-shadow:0 0 0 7px rgba(240,98,146,.10),0 0 22px rgba(240,98,146,.55)}}',
    '@keyframes suriCoachPulse2{0%{transform:scale(.96);opacity:.9}70%{transform:scale(1.12);opacity:0}100%{transform:scale(1.12);opacity:0}}',
    '@media (prefers-reduced-motion: reduce){#suriCoach .sc-ring,#suriCoach .sc-ring:after{animation:none!important}}',
    '#suriCoach .sc-bubble{position:fixed;max-width:min(272px,calc(100vw - 24px));background:#fff;color:#2a2126;border-radius:14px;padding:10px 12px 9px;box-shadow:0 10px 30px rgba(20,10,15,.22),0 1px 0 rgba(0,0,0,.04);pointer-events:none;box-sizing:border-box;animation:suriCoachIn .22s ease-out}',
    '@keyframes suriCoachIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}',
    '#suriCoach .sc-bubble:before{content:"";position:absolute;left:var(--ax,50%);width:12px;height:12px;background:inherit;transform:translateX(-50%) rotate(45deg);border-radius:2px}',
    '#suriCoach .sc-bubble[data-arrow="up"]:before{top:-5px;box-shadow:-1px -1px 0 rgba(0,0,0,.05)}',
    '#suriCoach .sc-bubble[data-arrow="down"]:before{bottom:-5px;box-shadow:1px 1px 0 rgba(0,0,0,.05)}',
    '#suriCoach .sc-text{margin:0;font-size:12.5px;line-height:1.5;letter-spacing:-.2px;word-break:keep-all;padding-right:2px}',
    '#suriCoach .sc-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:7px}',
    '#suriCoach .sc-dots{display:flex;gap:4px;align-items:center}',
    '#suriCoach .sc-dots i{width:5px;height:5px;border-radius:50%;background:#e8d3db;display:block}',
    '#suriCoach .sc-dots i.on{background:#F06292;width:6px;height:6px}',
    '#suriCoach .sc-btn{pointer-events:auto;border:0;border-radius:11px;padding:0 11px;height:28px;font:700 11.5px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;touch-action:manipulation;cursor:pointer}',
    '#suriCoach .sc-skip{background:transparent;color:#8b7d84;padding:0 4px;font-weight:600}',
    '#suriCoach .sc-next{background:#F06292;color:#fff;box-shadow:0 2px 8px rgba(240,98,146,.35)}',
    'html.suri-theme-dark #suriCoach .sc-bubble{background:#1C1C1E;color:#EDEDEF;box-shadow:0 10px 30px rgba(0,0,0,.8),0 0 0 1px rgba(255,255,255,.09)}',
    'html.suri-theme-dark #suriCoach .sc-skip{color:#A0A6B0}',
    'html.suri-theme-dark #suriCoach .sc-dots i{background:#3A3A3E}',
    'html.suri-theme-dark #suriCoach .sc-dots i.on{background:#F06292}'
  ].join('\n');

  function injectStyle() {
    if (doc.getElementById('suriCoachStyle')) return;
    var s = doc.createElement('style');
    s.id = 'suriCoachStyle';
    s.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(s);
  }

  function build() {
    injectStyle();
    el = doc.createElement('div');
    el.id = 'suriCoach';
    el.hidden = true;
    el.setAttribute('data-i18n-skip', '');
    ring = doc.createElement('div');
    ring.className = 'sc-ring';
    bubble = doc.createElement('div');
    bubble.className = 'sc-bubble';
    bubble.setAttribute('role', 'status');
    bubble.innerHTML = '<p class="sc-text"></p><div class="sc-foot"><span class="sc-dots"><i></i><i></i><i></i></span><span class="sc-actions"><button type="button" class="sc-btn sc-skip"></button><button type="button" class="sc-btn sc-next" hidden></button></span></div>';
    el.appendChild(ring);
    el.appendChild(bubble);
    doc.body.appendChild(el);
    textEl = bubble.querySelector('.sc-text');
    dotsBox = bubble.querySelector('.sc-dots');
    skipBtn = bubble.querySelector('.sc-skip');
    nextBtn = bubble.querySelector('.sc-next');
    skipBtn.textContent = t(KO.skip);
    skipBtn.setAttribute('aria-label', t(KO.skip));
    nextBtn.textContent = t(KO.ok);
    skipBtn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); finish(); });
    nextBtn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); finish(); });
  }

  function place() {
    if (!visible || !el) return;
    var s = STEPS[step];
    if (!s) return;
    var cam = doc.getElementById('camview');
    if (cam && cam.classList.contains('show')) { el.style.visibility = 'hidden'; return; }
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
    var pad = 9;
    /* 화면 밖으로 잘리지 않게 링을 화면 안으로 붙여 둔다 */
    var rl = Math.max(2, r.left - pad), rt = Math.max(2, r.top - pad);
    var rr = Math.min(vw - 2, r.left + r.width + pad), rb = Math.min(vh - 2, r.top + r.height + pad);
    var rw = Math.max(12, rr - rl), rh = Math.max(12, rb - rt);
    ring.style.left = Math.round(rl) + 'px';
    ring.style.top = Math.round(rt) + 'px';
    ring.style.width = Math.round(rw) + 'px';
    ring.style.height = Math.round(rh) + 'px';

    var gap = 14;
    var below = (r.bottom + gap + bh + 10) < vh;
    var top = below ? (r.bottom + gap) : (r.top - gap - bh);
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
    nextBtn.hidden = !s.confirm;
    nextBtn.textContent = t(KO.ok);
    var dots = dotsBox.children;
    for (var i = 0; i < dots.length; i++) dots[i].className = (i + 1 === step) ? 'on' : '';
  }

  function show(n) {
    if (n < 1 || n > 3) return;
    if (!el) build();
    step = n;
    visible = true;
    el.hidden = false;
    paintStep();
    place();
    if (!ticker) ticker = setInterval(place, 200);
  }

  function finish() {
    visible = false;
    step = 0;
    if (el) el.hidden = true;
    if (ticker) { clearInterval(ticker); ticker = 0; }
    done();
  }

  /* ------------------------------------------------------------ triggers */
  function watchPhoto() {
    var p = doc.getElementById('photo');
    if (!p || p.__suriCoachWatched) return;
    p.__suriCoachWatched = 1;
    new MutationObserver(function () {
      if (step >= 2) return;
      if (!photoReady()) return;
      setTimeout(function () { if (visible && step < 2) show(2); }, 450);
    }).observe(p, { attributes: true, attributeFilter: ['src', 'style'] });
  }

  function watchBrows() {
    var w = doc.getElementById('world');
    if (!w || w.__suriCoachWatched) return;
    w.__suriCoachWatched = 1;
    new MutationObserver(function (muts) {
      if (!visible || step < 2 || step >= 3) return;
      for (var i = 0; i < muts.length; i++) {
        var added = muts[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          var n = added[j];
          if (n.nodeType !== 1 || !n.classList || !n.classList.contains('brow')) continue;
          if (/^기존 눈썹 (왼쪽|오른쪽)$/.test(n.dataset.name || '')) continue;
          setTimeout(function () { if (visible && step < 3) show(3); }, 650);
          return;
        }
      }
    }).observe(w, { childList: true });
  }

  function watchCamera() {
    var cam = doc.getElementById('camview');
    if (!cam) return;
    new MutationObserver(function () { place(); }).observe(cam, { attributes: true, attributeFilter: ['class', 'style'] });
  }

  function boot() {
    if (booted) return;
    booted = true;
    if (doc.getElementById('dark1-brow-theme')) doc.documentElement.classList.add('suri-theme-dark');
    build();
    watchPhoto();
    watchBrows();
    watchCamera();
    window.addEventListener('resize', place);
    window.addEventListener('orientationchange', place);
    window.addEventListener('scroll', place, true);
    doc.addEventListener('assifit:langchange', function () {
      skipBtn.textContent = t(KO.skip);
      nextBtn.textContent = t(KO.ok);
      if (visible) paintStep();
      place();
    });
    /* 이미 사진이 있는 상태로 들어왔다면 2단계부터 */
    setTimeout(function () {
      if (!visible) show(photoReady() ? 2 : 1);
    }, 700);
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
