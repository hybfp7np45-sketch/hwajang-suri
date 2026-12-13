/* v20.12 ── 컬러·지우기·레이어 등 하단 패널이 열려도 사진 위 플로팅 줄
 * (#photoHistoryControls: 눈썹 영역 조정 · 확대 초기화 · 되돌리기 · 다시실행 · 원본 비교)이
 * 열린 패널 바로 위에 떠서 항상 누를 수 있게 한다.
 * 다른 스크립트가 inline bottom을 덮어써도 이기도록 CSS 변수 + !important 로 적용한다. */
(function () {
  'use strict';
  if (window.__suriPanelLiftV212) return;
  window.__suriPanelLiftV212 = 1;
  var doc = document;

  var PANELS = ['areaAdjustPanelV201', 'sheet', 'colorbar', 'browErasePanel', 'browErasePanelV133', 'layers'];

  function openTop(el, stageRect) {
    if (!el) return null;
    var cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return null;
    var r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) return null;
    /* 스테이지 위쪽(사진 영역)에 실제로 떠 있는 패널만 계산한다 */
    if (r.top > stageRect.bottom - 4) return null;
    if (r.bottom < stageRect.top) return null;
    return r.top;
  }

  function sync() {
    var controls = doc.getElementById('photoHistoryControls');
    var stage = doc.getElementById('stage');
    if (!controls || !stage) return;
    var sr = stage.getBoundingClientRect();
    var top = null;
    for (var i = 0; i < PANELS.length; i++) {
      var el = doc.getElementById(PANELS[i]);
      var t = openTop(el, sr);
      if (t !== null && (top === null || t < top)) top = t;
    }
    var bottom = top === null ? 10 : Math.max(10, Math.round(sr.bottom - top) + 4);
    controls.style.setProperty('--suriLiftBottom', bottom + 'px');
  }

  function queue() {
    if (queue.raf) return;
    queue.raf = requestAnimationFrame(function () { queue.raf = 0; sync(); });
  }

  function watch() {
    queue();
    PANELS.forEach(function (id) {
      var el = doc.getElementById(id);
      if (!el || el.__suriLiftWatch) return;
      el.__suriLiftWatch = 1;
      new MutationObserver(queue).observe(el, { attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
    });
    var stage = doc.getElementById('stage');
    if (stage && window.ResizeObserver && !stage.__suriLiftRO) {
      stage.__suriLiftRO = new ResizeObserver(queue);
      stage.__suriLiftRO.observe(stage);
    }
    window.addEventListener('resize', queue);
    window.addEventListener('orientationchange', queue);
  }

  /* 패널 요소들은 나중에 만들어지기도 하므로 몇 번 더 붙인다 */
  function boot() {
    watch();
    var n = 0;
    var timer = setInterval(function () {
      watch();
      if (++n > 20) clearInterval(timer);
    }, 500);
    doc.addEventListener('pointerup', queue, true);
    doc.addEventListener('click', queue, true);
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
