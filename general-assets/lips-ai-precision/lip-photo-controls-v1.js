/* v1 ── 입술 화면 사진 위 플로팅 줄 [확대 초기화] [되돌리기] [원본 비교]
 * 눈썹 화면은 창(시트)이 아래에서 올라와 줄이 사진 위쪽에 떠 있고,
 * 입술 화면은 탭·컬러 창이 위에서 내려오므로 이 줄은 창 바로 아래 오른쪽에 붙는다.
 * 컬러 창이 열리고 닫히면 위치가 따라 움직이고, 라이트/다크 모두 같은 모양이다. */
(function () {
  'use strict';
  if (window.__suriLipPhotoControlsV1) return;
  window.__suriLipPhotoControlsV1 = 1;

  var doc = document;
  var row, zoomBtn;

  var CSS = [
    '#lipPhotoControls{position:absolute;right:8px;top:8px;z-index:6;display:flex;align-items:center;gap:6px;pointer-events:none;transition:top .12s ease}',
    '#lipPhotoControls[hidden]{display:none!important}',
    '#lipPhotoControls>button{position:static!important;right:auto!important;left:auto!important;top:auto!important;bottom:auto!important;margin:0!important;flex:0 0 auto;pointer-events:auto;height:26px;min-height:0;padding:0 9px;display:inline-flex;align-items:center;justify-content:center;border-radius:13px;border:1px solid #f0d7e2;background:rgba(255,255,255,.94);color:#bd6d90;font:700 9.5px/1 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;letter-spacing:-.1px;white-space:nowrap;box-shadow:0 1px 4px rgba(120,60,90,.10);touch-action:manipulation;-webkit-tap-highlight-color:transparent}',
    '#lipPhotoControls>button:active{background:#fdeaf3}',
    '#lipPhotoControls>#lipCompare[aria-pressed="true"]{background:#f9dce8;border-color:#efc3d6}',
    '#lipPhotoControls>button:disabled{opacity:.45}',
    'html.suri-theme-dark #lipPhotoControls>button{background:rgba(28,28,30,.92);border-color:rgba(255,255,255,.16);color:#E6C5D4;box-shadow:0 1px 5px rgba(0,0,0,.45)}',
    'html.suri-theme-dark #lipPhotoControls>button:active{background:#2A2A2E}',
    'html.suri-theme-dark #lipPhotoControls>#lipCompare[aria-pressed="true"]{background:#3A2833;border-color:rgba(240,120,165,.45);color:#F2C9DB}',
    /* 경계 조정·지우기 중에는 이 줄을 쓰지 않는다 */
    '.app.boundary-edit #lipPhotoControls>#lipCompare,.app.boundary-edit #lipPhotoControls>#lipZoomReset{display:none!important}',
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
    var undo = doc.getElementById('lipGlobalUndo');
    var compare = doc.getElementById('lipCompare');
    if (undo) row.appendChild(undo);
    if (compare) row.appendChild(compare);
    stage.appendChild(row);
    row.hidden = true;

    /* 버튼 숨김 상태(사진 없음·되돌릴 작업 없음)가 바뀌면 줄도 따라 숨고 보인다 */
    if ('MutationObserver' in window) {
      var mo = new MutationObserver(function () { syncVisible(); place(); });
      [zoomBtn, undo, compare].forEach(function (b) { if (b) mo.observe(b, { attributes: true, attributeFilter: ['hidden'] }); });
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
    /* 사진이 바뀌면 되돌리기 버튼 상태가 늦게 갱신되므로 잠깐 뒤 한 번 더 맞춘다 */
    var photo2 = doc.getElementById('photo');
    if (photo2) photo2.addEventListener('load', function () { setTimeout(place, 60); setTimeout(place, 400); });
    place();
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', build, { once: true });
  else build();
})();
