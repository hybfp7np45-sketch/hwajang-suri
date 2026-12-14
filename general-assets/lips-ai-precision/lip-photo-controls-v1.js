/* v2 ── 입술 화면 사진 위 플로팅 줄 [확대 초기화] [↶] [↷] [원본 비교]
 * 눈썹 화면(20-7)과 같은 앞/뒤 화살표 아이콘을 쓴다: 되돌리기 ↶ · 다시 실행 ↷.
 * 눈썹 화면은 창(시트)이 아래에서 올라와 줄이 사진 위쪽에 떠 있고,
 * 입술 화면은 탭·컬러 창이 위에서 내려오므로 이 줄은 창 바로 아래 오른쪽에 붙는다.
 * 컬러 창이 열리고 닫히면 위치가 따라 움직이고, 라이트/다크 모두 같은 모양이다. */
(function () {
  'use strict';
  if (window.__suriLipPhotoControlsV2) return;
  window.__suriLipPhotoControlsV2 = 1;

  var doc = document;
  var row, zoomBtn, undoBtn, redoBtn, compareBtn;

  /* 눈썹 화면(20-7)의 되돌리기 화살표와 같은 모양. 다시 실행은 좌우로 뒤집어 쓴다. */
  var HISTORY_ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M16.7 19.2 A8.45 8.45 0 1 0 8.3 19.7 M3.5 19.5 L8.3 19.7 L7.8 14.9"/></svg>';

  var CSS = [
    '#lipPhotoControls{position:absolute;right:8px;top:8px;z-index:6;display:flex;align-items:center;gap:6px;pointer-events:none;transition:top .12s ease}',
    '#lipPhotoControls[hidden]{display:none!important}',
    '#lipPhotoControls>button{position:static!important;right:auto!important;left:auto!important;top:auto!important;bottom:auto!important;margin:0!important;flex:0 0 auto;pointer-events:auto;height:26px;min-height:0;padding:0 9px;display:inline-flex;align-items:center;justify-content:center;border-radius:13px;border:1px solid #f0d7e2;background:rgba(255,255,255,.94);color:#bd6d90;font:700 9.5px/1 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;letter-spacing:-.1px;white-space:nowrap;box-shadow:0 1px 4px rgba(120,60,90,.10);touch-action:manipulation;-webkit-tap-highlight-color:transparent}',
    '#lipPhotoControls>button:active{background:#fdeaf3}',
    '#lipPhotoControls>#lipCompare[aria-pressed="true"]{background:#f9dce8;border-color:#efc3d6}',
    '#lipPhotoControls>button:disabled{opacity:.45}',
    /* 되돌리기·다시 실행은 글자 없이 화살표만: 동그란 작은 버튼 */
    '#lipPhotoControls>#lipGlobalUndo,#lipPhotoControls>#lipGlobalRedo{min-width:28px!important;padding:0 6px!important}',
    '#lipPhotoControls>#lipGlobalUndo svg,#lipPhotoControls>#lipGlobalRedo svg{width:15px!important;height:15px!important;display:block!important}',
    '#lipPhotoControls>#lipGlobalRedo svg{transform:scaleX(-1)}',
    /* 헤더 [?] — 코치마크 CSS의 margin:0!important 를 이기고 오른쪽 묶음을 오른쪽으로 민다 */
    'html main.app>header>#suriCoachHelp{margin-left:auto!important;margin-right:0!important}',
    /* 320px대: 왼쪽 세 버튼과 ?·상담 확정·저장 사이에 빈 공간이 남도록 조금씩 줄인다 */
    '@media (max-width:340px){html main.app>header{gap:5px!important;padding-left:9px!important;padding-right:9px!important}html main.app>header>.tool{width:36px!important;height:36px!important}html main.app>header>.save{width:36px!important}html main.app>header>#suriConsultConfirm{padding:0 8px!important;font-size:10.5px!important}}',
    'html.suri-theme-dark #lipPhotoControls>button{background:rgba(28,28,30,.92);border-color:rgba(255,255,255,.16);color:#E6C5D4;box-shadow:0 1px 5px rgba(0,0,0,.45)}',
    'html.suri-theme-dark #lipPhotoControls>button:active{background:#2A2A2E}',
    'html.suri-theme-dark #lipPhotoControls>#lipCompare[aria-pressed="true"]{background:#3A2833;border-color:rgba(240,120,165,.45);color:#F2C9DB}',
    /* 경계 조정·지우기 중에는 이 줄을 쓰지 않는다 */
    '.app.boundary-edit #lipPhotoControls>#lipCompare,.app.boundary-edit #lipPhotoControls>#lipZoomReset,.app.boundary-edit #lipPhotoControls>#lipGlobalUndo,.app.boundary-edit #lipPhotoControls>#lipGlobalRedo{display:none!important}',
    '.app.lip-erasing #lipPhotoControls{display:none!important}'
  ].join('\n');

  function injectStyle() {
    if (doc.getElementById('suriLipPhotoControlsStyle')) return;
    var s = doc.createElement('style');
    s.id = 'suriLipPhotoControlsStyle';
    s.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(s);
  }

  function stageEl() { return doc.querySelector('.stage'); }

  /* 헤더 순서: [홈][카메라][사진] ··· [?][상담 확정][저장]
   * 상담 확정 버튼은 consult-history.js가, ? 는 코치마크가 각자 #save 앞뒤에 끼워 넣는다.
   * 그래서 두 스크립트가 모두 끝난 뒤 ? 를 상담 확정 왼쪽에 다시 붙이고,
   * 오른쪽 묶음의 첫 버튼(? )이 남는 공간을 밀어내 오른쪽 정렬이 되게 한다. */
  function orderHeader() {
    var head = doc.querySelector('main.app>header') || doc.querySelector('header');
    var save = doc.getElementById('save');
    if (!head || !save || save.parentNode !== head) return;
    var help = doc.getElementById('suriCoachHelp');
    var prev = save.previousElementSibling;
    var consult = (prev && prev.tagName === 'BUTTON' && prev.id !== 'suriCoachHelp') ? prev : null;
    var anchor = consult || save;
    if (help && help.parentNode === head && help.nextElementSibling !== anchor) head.insertBefore(help, anchor);
    if (head.lastElementChild !== save) head.appendChild(save);
    /* ? 가 있으면 오른쪽 묶음 전체가 ? 와 함께 오른쪽으로 붙고, 없으면 상담 확정이 그 역할을 한다 */
    var hasHelp = !!(help && help.parentNode === head);
    if (hasHelp) { if (consult) consult.style.marginLeft = '0'; save.style.marginLeft = '0'; }
    else { if (consult) consult.style.marginLeft = 'auto'; save.style.marginLeft = '0'; }
  }

  /* 컬러 창(탭 바로 아래로 내려오는 창)의 아래끝보다 조금 아래, 오른쪽 정렬 */
  function place() {
    if (!row) return;
    var stage = stageEl();
    if (!stage) return;
    var sr = stage.getBoundingClientRect();
    if (!sr.height) return;
    var top = 8;
    var cp = doc.getElementById('color-panel');
    if (cp && !cp.hidden) {
      var cr = cp.getBoundingClientRect();
      if (cr.height > 2 && cr.bottom > sr.top) top = Math.max(8, Math.round(cr.bottom - sr.top) + 8);
    }
    var panel = doc.querySelector('.panel');
    if (panel && cp && cp.hidden) {
      var pr = panel.getBoundingClientRect();
      if (pr.height > 2 && pr.bottom > sr.top) top = Math.max(8, Math.round(pr.bottom - sr.top) + 8);
    }
    /* 창이 사진 높이보다 커지는 화면(짧은 웹뷰·가로 화면)에서는 이 줄이 .stage(overflow:hidden)
       밖으로 밀려 통째로 잘려 사라진다. 사진 안쪽 아래오른쪽에 반드시 남도록 높이를 가둔다. */
    var rh = row.offsetHeight || 26;
    var maxTop = Math.max(8, Math.round(sr.height) - rh - 6);
    if (top > maxTop) top = maxTop;
    row.style.top = top + 'px';
    syncVisible();
  }

  /* 사진이 없거나, 보여 줄 버튼이 하나도 없으면 줄 자체를 감춘다 */
  function syncVisible() {
    if (!row) return;
    var any = false;
    for (var i = 0; i < row.children.length; i++) {
      var b = row.children[i];
      if (!b.hidden && getComputedStyle(b).display !== 'none') { any = true; break; }
    }
    var photo = doc.getElementById('photo');
    if (!photo || !photo.naturalWidth) any = false;
    row.hidden = !any;
  }

  /* 되돌리기 버튼은 HTML 버튼을 그대로 쓰되, 예전 캐시(글자 '되돌리기')여도 화살표로 바꾼다 */
  function asIcon(btn, label) {
    if (!btn) return;
    btn.innerHTML = HISTORY_ARROW;
    btn.setAttribute('aria-label', label);
    btn.setAttribute('title', label);
    btn.classList.add('icon');
  }

  function build() {
    var stage = stageEl();
    if (!stage || doc.getElementById('lipPhotoControls')) return;
    injectStyle();
    row = doc.createElement('div');
    row.id = 'lipPhotoControls';
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', '사진 보기 도구');

    zoomBtn = doc.createElement('button');
    zoomBtn.type = 'button';
    zoomBtn.id = 'lipZoomReset';
    zoomBtn.textContent = '확대 초기화';
    zoomBtn.title = '확대·이동을 처음 상태로';
    zoomBtn.setAttribute('aria-label', '확대·이동을 처음 상태로');
    zoomBtn.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    zoomBtn.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      try { if (typeof resetView === 'function') resetView(); } catch (_) {}
      place();
    });

    row.appendChild(zoomBtn);
    undoBtn = doc.getElementById('lipGlobalUndo');
    redoBtn = doc.getElementById('lipGlobalRedo');
    compareBtn = doc.getElementById('lipCompare');
    asIcon(undoBtn, '되돌리기');
    if (!redoBtn) {
      /* 아주 예전 캐시 페이지만 다시 실행 버튼을 여기서 만들어 준다 */
      redoBtn = doc.createElement('button');
      redoBtn.type = 'button';
      redoBtn.id = 'lipGlobalRedo';
      redoBtn.hidden = true;
      redoBtn.disabled = true;
      redoBtn.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        try { if (typeof window.lipRedoLipWork === 'function') window.lipRedoLipWork(); } catch (_) {}
      });
    }
    asIcon(redoBtn, '다시 실행');
    if (undoBtn) row.appendChild(undoBtn);
    if (redoBtn) row.appendChild(redoBtn);
    if (compareBtn) row.appendChild(compareBtn);
    stage.appendChild(row);
    row.hidden = true;

    /* 버튼 숨김 상태(사진 없음·되돌릴 작업 없음)가 바뀌면 줄도 따라 숨고 보인다 */
    if ('MutationObserver' in window) {
      var mo = new MutationObserver(function () { syncVisible(); place(); });
      [zoomBtn, undoBtn, redoBtn, compareBtn].forEach(function (b) { if (b) mo.observe(b, { attributes: true, attributeFilter: ['hidden', 'disabled'] }); });
      var photo = doc.getElementById('photo');
      if (photo) mo.observe(photo, { attributes: true, attributeFilter: ['src', 'style'] });
      var cp = doc.getElementById('color-panel');
      if (cp) mo.observe(cp, { attributes: true, attributeFilter: ['hidden'] });
      var app = doc.querySelector('main.app');
      if (app) mo.observe(app, { attributes: true, attributeFilter: ['class'] });
    }
    if ('ResizeObserver' in window) {
      var ro = new ResizeObserver(function () { place(); });
      ro.observe(stage);
      var cp2 = doc.getElementById('color-panel');
      if (cp2) ro.observe(cp2);
      var panel = doc.querySelector('.panel');
      if (panel) ro.observe(panel);
    }
    window.addEventListener('resize', place);
    window.addEventListener('orientationchange', place);
    doc.addEventListener('assifit:langchange', place);
    /* 탭·컬러 선택 등 무엇을 누르든 창 높이가 바뀔 수 있으니 한 박자 뒤 위치를 다시 맞춘다 */
    doc.addEventListener('pointerup', function () { setTimeout(place, 40); }, true);
    doc.addEventListener('keyup', function () { setTimeout(place, 40); }, true);
    doc.addEventListener('transitionend', function () { place(); }, true);
    setTimeout(place, 900);
    setTimeout(place, 2000);
    /* 상담 확정·? 버튼이 나중에 끼워져도 헤더 순서를 지킨다 */
    orderHeader();
    if ('MutationObserver' in window) {
      var head = doc.querySelector('main.app>header') || doc.querySelector('header');
      if (head) new MutationObserver(function () { orderHeader(); }).observe(head, { childList: true });
    }
    setTimeout(orderHeader, 400);
    setTimeout(orderHeader, 1200);
    doc.addEventListener('assifit:langchange', orderHeader);

    /* 사진이 바뀌면 되돌리기 버튼 상태가 늦게 갱신되므로 잠깐 뒤 한 번 더 맞춘다 */
    var photo2 = doc.getElementById('photo');
    if (photo2) photo2.addEventListener('load', function () { setTimeout(place, 60); setTimeout(place, 400); setTimeout(place, 1200); });
    place();
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', build, { once: true });
  else build();
})();
