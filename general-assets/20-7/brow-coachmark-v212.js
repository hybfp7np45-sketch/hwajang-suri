/* v20.13 ── 눈썹 화면 첫 진입 인터랙티브 깜빡이 코치마크 (4단계) + 다시 보기(?)
 * 화면을 가리는 모달이 아니라 실제 버튼 위에 동그란 펄스 링 + 말풍선을 띄운다.
 * 1단계 사진 불러오기 → 2단계 양쪽/오른쪽/왼쪽 선택 → 3단계 눈썹 불러오기 → 4단계 편집 안내.
 * 2단계는 드롭다운을 누르거나 고르는 즉시 3단계로 넘어가고, 3단계는 눈썹이 캔버스에 추가되는 즉시 4단계로 넘어간다.
 * v20.13 ── 4단계에 들어가면 방금 불러온 눈썹을 자동으로 선택해 상단 작업창(#editbar)을 띄우고,
 * 눈썹 영역과 작업창 두 곳에 핑크 링을 동시에 보여 준다. 말풍선은 눈썹 바로 아래에 둔다.
 * '건너뛰기'·4단계 '확인' 뒤에도 헤더 오른쪽 ? 버튼으로 언제든 다시 볼 수 있다. */
(function () {
  'use strict';
  if (window.__suriBrowCoachV212) return;
  window.__suriBrowCoachV212 = 1;

  var KEY = 'hwajang-brow-coach-v1';
  var doc = document;

  function read() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function markDone() { try { localStorage.setItem(KEY, 'done'); } catch (e) {} }
  function markUnseen() { try { localStorage.removeItem(KEY); } catch (e) {} }
  function seenBefore() { return read() === 'done'; }

  var KO = {
    one: '여기를 눌러 사진을 불러오세요',
    two: '양쪽인지 오른쪽·왼쪽인지 선택해 주세요',
    three: '원하는 눈썹을 눌러 불러와 주세요',
    four: '불러온 눈썹을 선택해 크기와 기울기를 조절하고, 위 작업창에서 컬러·진하기 등을 조절하세요',
    skip: '건너뛰기',
    next: '다음',
    ok: '확인',
    help: '사용법 다시 보기'
  };

  function t(k) {
    try { return (window.assifitI18n && window.assifitI18n.t) ? window.assifitI18n.t(k) : k; } catch (e) { return k; }
  }

  var el, ring, ring2, bubble, textEl, skipBtn, nextBtn, dotsBox, helpBtn;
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

  /* 3단계: 눈썹 기법 카드(#rail) → 모양 카드(#designRail) → 시트 순서로 지금 보이는 영역 */
  function cardsArea() {
    var rail = doc.getElementById('rail');
    if (rail && rail.style.display !== 'none' && rail.children.length) {
      var r = rail.getBoundingClientRect();
      if (r.height > 8 && r.width > 8) return r;
    }
    var dr = doc.getElementById('designRail');
    if (dr && dr.style.display !== 'none' && dr.children.length) {
      var d = dr.getBoundingClientRect();
      if (d.height > 8 && d.width > 8) return d;
    }
    var sheet = doc.getElementById('sheet');
    if (sheet) {
      var s = sheet.getBoundingClientRect();
      if (s.height > 8) return s;
    }
    return null;
  }

  var STEPS = {
    1: { key: 'one', target: function () { return unionOf('#cam,#gallery'); }, confirm: false, next: false },
    2: { key: 'two', target: function () { return rectOf('#browPlacementControl') || rectOf('#browPlacementSide'); }, confirm: false, next: true },
    3: { key: 'three', target: cardsArea, confirm: false, next: false, above: true },
    4: { key: 'four', target: browRects, confirm: true, next: false }
  };

  /* ---------------------------------------------------------------- style */
  var CSS = [
    '#suriCoach{position:fixed;left:0;top:0;width:100%;height:0;z-index:2147483645;pointer-events:none;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif}',
    '#suriCoach[hidden]{display:none!important}',
    '#suriCoach .sc-ring{position:fixed;border-radius:999px;border:2px solid #F06292;box-shadow:0 0 0 3px rgba(240,98,146,.20),0 0 16px rgba(240,98,146,.45);pointer-events:none;animation:suriCoachPulse 1.5s ease-in-out infinite;transition:left .18s ease,top .18s ease,width .18s ease,height .18s ease;box-sizing:border-box}',
    '#suriCoach .sc-ring:after{content:"";position:absolute;inset:-9px;border-radius:999px;border:2px solid rgba(240,98,146,.42);animation:suriCoachPulse2 1.5s ease-in-out infinite}',
    '#suriCoach .sc-ring.sc-box,#suriCoach .sc-ring.sc-box:after{border-radius:16px}',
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
    'html.suri-theme-dark #suriCoach .sc-dots i.on{background:#F06292}',
    /* 헤더 ? 다시 보기 버튼 */
    '#suriCoachHelp{width:26px!important;height:26px!important;min-width:26px!important;max-width:26px!important;flex:0 0 auto!important;margin:0!important;padding:0!important;border-radius:999px!important;border:1px solid #d9eef8!important;background:#f4fbfe!important;color:#4caedc!important;display:grid!important;place-items:center!important;align-self:center!important;box-shadow:none!important;font:700 13px/1 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif!important;-webkit-appearance:none!important;appearance:none!important;touch-action:manipulation!important;cursor:pointer!important;z-index:41!important}',
    '#suriCoachHelp:active{background:#e8f7fd!important}',
    'html.suri-theme-dark #suriCoachHelp{background:#1C1C1E!important;border:1px solid rgba(255,255,255,.14)!important;color:#EDEDEF!important}',
    'html.suri-theme-dark #suriCoachHelp:active{background:#26262A!important}'
  ].join('\n');

  function injectStyle() {
    if (doc.getElementById('suriCoachStyle')) return;
    var s = doc.createElement('style');
    s.id = 'suriCoachStyle';
    s.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(s);
  }

  function buildHelp() {
    if (helpBtn && doc.body.contains(helpBtn)) return;
    var head = doc.querySelector('header');
    if (!head) return;
    if (doc.getElementById('suriCoachHelp')) { helpBtn = doc.getElementById('suriCoachHelp'); return; }
    helpBtn = doc.createElement('button');
    helpBtn.type = 'button';
    helpBtn.id = 'suriCoachHelp';
    helpBtn.setAttribute('aria-label', t(KO.help));
    helpBtn.setAttribute('title', t(KO.help));
    helpBtn.textContent = '?';
    helpBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      restart();
    });
    var save = doc.getElementById('save');
    var consult = doc.getElementById('suriConsultConfirm');
    /* v20.14 ── 헤더 순서: [?] [상담 확정] [저장] */
    if (consult && consult.parentNode === head) head.insertBefore(helpBtn, consult);
    else if (save && save.parentNode === head) head.insertBefore(helpBtn, save);
    else head.appendChild(helpBtn);
  }

  function build() {
    injectStyle();
    el = doc.createElement('div');
    el.id = 'suriCoach';
    el.hidden = true;
    ring = doc.createElement('div');
    ring.className = 'sc-ring';
    ring2 = doc.createElement('div');
    ring2.className = 'sc-ring sc-box';
    ring2.style.display = 'none';
    bubble = doc.createElement('div');
    bubble.className = 'sc-bubble';
    bubble.setAttribute('role', 'status');
    bubble.innerHTML = '<p class="sc-text"></p><div class="sc-foot"><span class="sc-dots"><i></i><i></i><i></i><i></i></span><span class="sc-actions"><button type="button" class="sc-btn sc-skip"></button><button type="button" class="sc-btn sc-next" hidden></button></span></div>';
    el.appendChild(ring);
    el.appendChild(ring2);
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
    var cam = doc.getElementById('camview');
    if (cam && cam.classList.contains('show')) { el.style.visibility = 'hidden'; ring.style.display = 'none'; if (ring2) ring2.style.display = 'none'; return; }
    el.style.visibility = '';
    if (ring2) ring2.style.display = 'none';

    var r = s.target();
    var vw = window.innerWidth || 390, vh = window.innerHeight || 844;
    var bw = bubble.offsetWidth || 240, bh = bubble.offsetHeight || 70;

    if (!r) {
      ring.style.display = 'none';
      if (ring2) ring2.style.display = 'none';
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
    /* 카드 줄이 하단 탭에 닿아 있으면 링이 탭 선을 넘지 않게 막는다 */
    if (s.above) {
      var bc = doc.getElementById('bottomControls');
      var bt = bc ? bc.getBoundingClientRect().top : 0;
      if (bt > 0 && rb > bt - 2) rb = bt - 2;
    }
    var rw = Math.max(12, rr - rl), rh = Math.max(12, rb - rt);
    ring.style.left = Math.round(rl) + 'px';
    ring.style.top = Math.round(rt) + 'px';
    ring.style.width = Math.round(rw) + 'px';
    ring.style.height = Math.round(rh) + 'px';

    /* 4단계 ── 상단 작업창(#editbar)에도 같은 핑크 링을 동시에 그린다 */
    var ebEl = doc.getElementById('editbar');
    var ebShown = !!(ebEl && ebEl.classList.contains('show') && ring2);
    var ebBottom = 0;
    if (ebShown) {
      var er = ebEl.getBoundingClientRect();
      if (er.width > 3 && er.height > 3) {
        var ep = 6;
        var e2l = Math.max(2, er.left - ep), e2t = Math.max(2, er.top - ep);
        var e2r = Math.min(vw - 2, er.left + er.width + ep), e2b = Math.min(vh - 2, er.top + er.height + ep);
        ring2.style.left = Math.round(e2l) + 'px';
        ring2.style.top = Math.round(e2t) + 'px';
        ring2.style.width = Math.round(Math.max(12, e2r - e2l)) + 'px';
        ring2.style.height = Math.round(Math.max(12, e2b - e2t)) + 'px';
        ring2.style.display = 'block';
        ebBottom = er.top + er.height;
      } else {
        ebShown = false;
      }
    }

    var gap = 14;
    /* 하단 탭·버튼줄은 말풍선으로 가리지 않는다 */
    var bcEl = doc.getElementById('bottomControls');
    var bcTop = bcEl ? bcEl.getBoundingClientRect().top : 0;
    /* 3단계는 카드·탭을 가리지 않도록 항상 카드 위쪽 빈 공간에 둔다 */
    var below;
    var top;
    if (step === 4) {
      /* 4단계는 눈썹 바로 아래 → 자리가 없으면 눈썹 위(작업창은 피해서) */
      below = true;
      top = r.bottom + 12;
      var limit4 = (bcTop > 0) ? (bcTop - 8) : (vh - 8);
      if (top + bh > limit4) {
        below = false;
        top = r.top - 12 - bh;
        if (ebShown && top < ebBottom + 10) top = ebBottom + 10;
      }
    } else {
      below = s.above ? false : ((r.bottom + gap + bh + 10) < vh);
      if (below) {
        top = r.bottom + gap;
      } else {
        var ceiling = r.top;
        if (s.above) {
          /* 사진 위 플로팅 줄이 카드 위에 떠 있으면 그 줄도 피해 올라간다 */
          var pc = doc.getElementById('photoHistoryControls');
          if (pc) {
            var pr = pc.getBoundingClientRect();
            if (pr.height > 0 && pr.top < ceiling && pr.top > 0) ceiling = pr.top;
          }
        }
        top = ceiling - gap - bh;
      }
    }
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
    nextBtn.hidden = !(s.confirm || s.next);
    nextBtn.textContent = t(s.confirm ? KO.ok : KO.next);
    var dots = dotsBox.children;
    for (var i = 0; i < dots.length; i++) dots[i].className = (i + 1 === step) ? 'on' : '';
  }

  function show(n) {
    if (n < 1 || n > 4) return;
    if (!el) build();
    if (!helpBtn) buildHelp();
    step = n;
    visible = true;
    el.hidden = false;
    if (n === 4) focusLoadedBrow();
    paintStep();
    place();
    if (!ticker) ticker = setInterval(place, 200);
    if (n === 3) {
      /* 3단계는 카드가 보여야 하므로, 안 열려 있으면 열고 조금 뒤에 다시 잰다 */
      ensureDesignRail();
      setTimeout(function () {
        if (visible && step === 3) { ensureDesignRail(); place(); }
      }, 420);
    }
  }

  function advance() {
    if (!visible) return;
    if (step === 2) { advanceFromTwo(); return; }
    if (step < 4) show(step + 1);
  }

  function finish() {
    visible = false;
    step = 0;
    if (el) el.hidden = true;
    if (ticker) { clearInterval(ticker); ticker = 0; }
    markDone();
  }

  function restart() {
    markUnseen();
    show(photoReady() ? 2 : 1);
  }

  /* 눈썹 모양/기법 카드가 보이지 않으면 '여자눈썹' 탭을 눌러 연다 */
  function ensureDesignRail() {
    var rail = doc.getElementById('rail');
    if (rail && rail.style.display !== 'none' && rail.children.length) return;
    var dr = doc.getElementById('designRail');
    if (dr && dr.style.display !== 'none' && dr.children.length) return;
    var tab = doc.getElementById('browTab');
    if (tab) { try { tab.click(); } catch (e) {} }
  }

  function advanceFromTwo() {
    if (!visible || step !== 2) return;
    ensureDesignRail();
    show(3);
  }

  /* 4단계 ── 방금 불러온 눈썹을 자동으로 선택해 상단 작업창(#editbar)을 띄운다.
     기법 카드로 눈썹을 올리면 앱이 일부러 선택을 풀어 두기 때문에, 코치마크가 대신 골라 준다. */
  function loadedBrow() {
    var w = doc.getElementById('world');
    if (!w) return null;
    var last = null, kids = w.children;
    for (var i = 0; i < kids.length; i++) {
      var n = kids[i];
      if (!n.classList || !n.classList.contains('brow')) continue;
      if (/^기존 눈썹 (왼쪽|오른쪽)$/.test(n.dataset.name || '')) continue;
      last = n;
    }
    return last;
  }

  function focusLoadedBrow() {
    var elb = loadedBrow();
    if (!elb) return;
    if (elb.classList.contains('selected')) return;
    try { if (window.suriSelectBrow) window.suriSelectBrow(elb); } catch (e) {}
  }

  /* ------------------------------------------------------------ triggers */
  function watchPhoto() {
    var p = doc.getElementById('photo');
    if (!p || p.__suriCoachWatched) return;
    p.__suriCoachWatched = 1;
    new MutationObserver(function () {
      if (!photoReady()) return;
      if (!visible || step !== 1) return;
      setTimeout(function () {
        if (visible && step === 1 && photoReady()) show(2);
      }, 300);
    }).observe(p, { attributes: true, attributeFilter: ['src', 'style'] });
  }

  function watchBrows() {
    var w = doc.getElementById('world');
    if (!w || w.__suriCoachWatched) return;
    w.__suriCoachWatched = 1;
    new MutationObserver(function (muts) {
      if (!visible || step !== 3) return;
      for (var i = 0; i < muts.length; i++) {
        var added = muts[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          var n = added[j];
          if (n.nodeType !== 1 || !n.classList || !n.classList.contains('brow')) continue;
          if (/^기존 눈썹 (왼쪽|오른쪽)$/.test(n.dataset.name || '')) continue;
          setTimeout(function () { if (visible && step === 3) show(4); }, 320);
          return;
        }
      }
    }).observe(w, { childList: true });
  }

  function watchPlacementPick() {
    doc.addEventListener('pointerdown', function (e) {
      if (!visible || step !== 2 || !e.target || !e.target.closest) return;
      if (!e.target.closest('#browPlacementControl')) return;
      /* 네이티브 선택창이 열릴 시간을 조금 주고 3단계로 */
      setTimeout(advanceFromTwo, 280);
    }, true);
    doc.addEventListener('click', function (e) {
      if (!visible || step !== 2 || !e.target || !e.target.closest) return;
      if (!e.target.closest('#browPlacementControl')) return;
      setTimeout(advanceFromTwo, 140);
    }, true);
    var sel = doc.getElementById('browPlacementSide');
    if (sel) sel.addEventListener('change', function () {
      if (visible && step === 2) advanceFromTwo();
    });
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
    buildHelp();
    watchPhoto();
    watchBrows();
    watchPlacementPick();
    watchCamera();
    window.addEventListener('resize', place);
    window.addEventListener('orientationchange', place);
    window.addEventListener('scroll', place, true);
    doc.addEventListener('assifit:langchange', function () {
      skipBtn.textContent = t(KO.skip);
      skipBtn.setAttribute('aria-label', t(KO.skip));
      nextBtn.textContent = t(KO.ok);
      if (helpBtn) {
        helpBtn.setAttribute('aria-label', t(KO.help));
        helpBtn.setAttribute('title', t(KO.help));
      }
      if (visible) paintStep();
      place();
    });
    /* 처음 방문이면 자동으로 시작. 이미 사진이 있는 상태면 2단계부터 */
    if (seenBefore()) return;
    setTimeout(function () {
      if (!visible && !seenBefore()) show(photoReady() ? 2 : 1);
    }, 700);
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
