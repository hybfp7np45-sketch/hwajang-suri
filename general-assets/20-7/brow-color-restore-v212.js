/* v20.12 ── 눈썹 컬러 창에 '원본 컬러' 복원 버튼 (일반 눈썹 · 눈썹 분리 기존 눈썹 모두)
 * 컬러를 칠하기 전 원래 눈썹 색(틴트/필터 해제)으로 되돌린다. */
(function () {
  'use strict';
  if (window.__suriBrowColorRestoreV212) return;
  window.__suriBrowColorRestoreV212 = 1;

  function t(k) {
    try { return (window.assifitI18n && window.assifitI18n.t) ? window.assifitI18n.t(k) : k; } catch (e) { return k; }
  }

  var CHECKER = 'repeating-conic-gradient(#d9d9d9 0% 25%, #fff 0% 50%) 50% / 10px 10px';

  function selectedBrow() {
    return document.querySelector('#world .brow.selected') || document.querySelector('.brow.selected');
  }

  function restoreOne(brow) {
    if (!brow) return;
    var img = brow.querySelector('img');
    var src = brow.dataset.src || (img && img.dataset.originalSrc);
    delete brow.dataset.color;
    delete brow.dataset.browColor;
    if (img && src) {
      img.dataset.originalSrc = src;
      img.src = src;
    }
  }

  function restore() {
    var el = selectedBrow();
    if (!el) return false;
    try { if (window.globalUndoSnapshotV185) window.globalUndoSnapshotV185(); } catch (e) {}
    var targets = [el];
    try {
      if (typeof window.browAppearanceTargets === 'function') {
        var list = window.browAppearanceTargets(el);
        if (list && list.length) targets = list;
      }
    } catch (e) {}
    targets.forEach(restoreOne);
    var bar = document.getElementById('colorbar');
    var sample = bar && bar.querySelector('.brow-current-color');
    if (sample) {
      sample.style.background = CHECKER;
      sample.style.backgroundSize = '10px 10px';
    }
    return true;
  }

  function build() {
    var bar = document.getElementById('colorbar');
    if (!bar) return false;
    var head = bar.querySelector('.colorhead');
    if (!head) return false;
    if (document.getElementById('browColorRestoreV212')) return true;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'browColorRestoreV212';
    btn.textContent = t('원본 컬러');
    btn.setAttribute('aria-label', t('원본 컬러'));
    btn.title = t('원본 컬러');
    btn.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      restore();
    });
    /* 눈썹 컬러 미리보기 사각형 바로 옆에 둔다 */
    var sample = head.querySelector('.brow-current-color');
    if (sample && sample.parentElement === head) head.insertBefore(btn, sample.nextSibling);
    else {
      var b = head.querySelector('b');
      if (b) head.insertBefore(btn, b.nextSibling);
      else head.appendChild(btn);
    }
    return true;
  }

  function boot() {
    build();
    /* 팔레트가 미리보기 사각형을 나중에 붙이므로, 붙는 순간 자리를 다시 잡는다 */
    var bar = document.getElementById('colorbar');
    if (bar && window.MutationObserver) {
      var pending = 0;
      new MutationObserver(function () {
        if (pending || document.getElementById('browColorRestoreV212')) return;
        pending = requestAnimationFrame(function () { pending = 0; build(); });
      }).observe(bar, { childList: true, subtree: true });
    }
    document.addEventListener('assifit:langchange', function () {
      var btn = document.getElementById('browColorRestoreV212');
      if (btn) { btn.textContent = t('원본 컬러'); btn.setAttribute('aria-label', t('원본 컬러')); btn.title = t('원본 컬러'); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
