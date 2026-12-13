/* v20.11 ── 콤보 눈썹 레이어 묶기 (그룹)
 * 레이어 창에서 두 개 이상의 레이어를 골라 [묶기] 하면, 캔버스에서 한 덩어리처럼
 * 함께 이동 · 회전(그룹 중심) · 크기 조절된다. [풀기] 로 다시 개별 레이어가 된다.
 * 그룹은 각 레이어의 dataset.group 만으로 표현하므로 되돌리기/저장(합성)과 그대로 맞물린다. */
(function () {
  'use strict';
  if (window.__suriComboGroupV211) return;
  window.__suriComboGroupV211 = 1;

  var doc = document;
  var picked = new Set();
  var seq = 0;

  function worldEl() { return doc.getElementById('world'); }
  function layersEl() { return doc.getElementById('layers'); }

  function browEls() {
    var w = worldEl();
    if (!w) return [];
    var out = [], kids = w.children;
    for (var i = 0; i < kids.length; i++) if (kids[i].classList && kids[i].classList.contains('brow')) out.push(kids[i]);
    return out;
  }
  function byId(id) { var list = browEls(); for (var i = 0; i < list.length; i++) if (list[i].dataset.id === id) return list[i]; return null; }
  function membersOf(el) {
    if (!el || !el.dataset || !el.dataset.group) return [];
    var g = el.dataset.group, list = browEls(), out = [];
    for (var i = 0; i < list.length; i++) if (list[i].dataset.group === g) out.push(list[i]);
    return out;
  }
  function groupOf(el) { var m = membersOf(el); return m.length > 1 ? m : null; }
  function selectedEl() {
    var w = worldEl();
    return w ? w.querySelector(':scope > .brow.selected') : null;
  }
  function canGroup(el) { return !!el && !/^기존 눈썹 (왼쪽|오른쪽)$/.test(el.dataset.name || ''); }
  function t(k) { try { return (window.assifitI18n && window.assifitI18n.t) ? window.assifitI18n.t(k) : k; } catch (e) { return k; } }
  function zoomNow() {
    var w = worldEl();
    var m = w && /scale\(([-\d.]+)\)/.exec(w.style.transform || '');
    var z = m ? Math.abs(parseFloat(m[1])) : 1;
    return (isFinite(z) && z > 0) ? z : 1;
  }

  /* ------------------------------------------------------------- 스타일 */
  var CSS = [
    /* 그룹에 속한 레이어는 개별 핸들을 감추고 그룹 테두리 핸들로 조절한다 */
    '.brow[data-group] .rh{display:none!important}',
    '.brow[data-group].selected:after{border-style:solid;border-color:rgba(240,98,146,.55)}',
    '#suriGroupFrame{position:absolute;z-index:2147479000;pointer-events:none;box-sizing:border-box;border:calc(1.2px / var(--gz,1)) dashed #e0457c;border-radius:calc(4px / var(--gz,1));transform-origin:50% 50%}',
    '#suriGroupFrame[hidden]{display:none!important}',
    '#suriGroupFrame .suri-gtag{position:absolute;left:0;top:calc(-15px / var(--gz,1));transform:rotate(calc(-1 * var(--grot,0rad)));transform-origin:0 100%;font:calc(9px / var(--gz,1))/1 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;font-weight:700;color:#d94f7c;background:#fff;padding:calc(2px / var(--gz,1)) calc(5px / var(--gz,1));border-radius:calc(6px / var(--gz,1));white-space:nowrap;letter-spacing:-.2px}',
    '#suriGroupFrame .suri-gh{position:absolute;width:calc(11px / var(--gz,1));height:calc(11px / var(--gz,1));background:#d94f7c;border:calc(1.5px / var(--gz,1)) solid #fff;border-radius:calc(2px / var(--gz,1));pointer-events:auto;touch-action:none;box-sizing:border-box;box-shadow:0 0 0 calc(.5px / var(--gz,1)) rgba(0,0,0,.18)}',
    '#suriGroupFrame .suri-gh:after{content:"";position:absolute;left:50%;top:50%;width:calc(30px / var(--gz,1));height:calc(30px / var(--gz,1));transform:translate(-50%,-50%)}',
    '#suriGroupFrame .suri-gh[data-gh="nw"]{left:calc(-6px / var(--gz,1));top:calc(-6px / var(--gz,1))}',
    '#suriGroupFrame .suri-gh[data-gh="ne"]{right:calc(-6px / var(--gz,1));top:calc(-6px / var(--gz,1))}',
    '#suriGroupFrame .suri-gh[data-gh="se"]{right:calc(-6px / var(--gz,1));bottom:calc(-6px / var(--gz,1))}',
    '#suriGroupFrame .suri-gh[data-gh="sw"]{left:calc(-6px / var(--gz,1));bottom:calc(-6px / var(--gz,1))}',
    '#suriGroupFrame .suri-gh-rot{left:50%;bottom:calc(-26px / var(--gz,1));transform:translateX(-50%);width:calc(17px / var(--gz,1));height:calc(17px / var(--gz,1));border-radius:50%;background:#d94f7c;border-color:#fff}',
    '#suriGroupFrame .suri-gh-rot:before{content:"↻";position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:calc(11px / var(--gz,1))/1 -apple-system,sans-serif;color:#fff}',
    'html.suri-theme-dark #suriGroupFrame .suri-gtag{background:#1C1C1E;color:#F06292}',
    /* 레이어 창 */
    '.layerrow.suri-grouped{border-color:rgba(240,98,146,.55)!important}',
    '.layerrow .suri-gchip{flex:0 0 auto;margin-left:auto;margin-right:4px;font:700 9px/1 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;color:#d94f7c;background:rgba(240,98,146,.12);border-radius:6px;padding:3px 5px;white-space:nowrap}',
    '.layerrow .suri-pick{flex:0 0 auto;width:20px;height:20px;border-radius:50%;border:1.5px solid #e2ccd4;background:#fff;color:#b9a3ab;font:700 12px/1 -apple-system,sans-serif;display:flex;align-items:center;justify-content:center;margin-left:4px;cursor:pointer;touch-action:manipulation}',
    '.layerrow .suri-pick.on{border-color:#F06292;background:#F06292;color:#fff}',
    'html.suri-theme-dark .layerrow .suri-pick{background:#1C1C1E;border-color:rgba(255,255,255,.18);color:#8B9098}',
    'html.suri-theme-dark .layerrow .suri-pick.on{background:#F06292;border-color:#F06292;color:#fff}',
    '.layer-controls .suri-ghint{grid-column:1 / -1;font:600 9.5px/1.3 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;color:#9d9095;text-align:center;padding:2px 0 1px;align-self:center}',
    '.layer-controls [data-sgroup],.layer-controls [data-sungroup]{grid-column:span 2;height:30px!important;min-width:0!important;padding:0 6px!important;font:700 11.5px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif!important;border-radius:9px!important;line-height:28px!important}',
    '.layer-controls [data-sgroup]{border-color:#F06292!important;background:#F06292!important;color:#fff!important}',
    '.layer-controls [data-sgroup]:disabled,.layer-controls [data-sungroup]:disabled{opacity:.4!important}',
    'html.suri-theme-dark .layer-controls .suri-ghint{color:#8B9098}',
    'html.suri-theme-dark .layer-controls [data-sungroup]{background:#1C1C1E!important;color:#EDEDEF!important;border-color:rgba(255,255,255,.16)!important}'
  ].join('\n');

  function injectStyle() {
    if (doc.getElementById('suriComboGroupStyle')) return;
    var s = doc.createElement('style');
    s.id = 'suriComboGroupStyle';
    s.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(s);
  }

  /* --------------------------------------------------------------- 프레임 */
  var frame = null;
  function ensureFrame() {
    if (frame && frame.isConnected) return frame;
    var w = worldEl();
    if (!w) return null;
    frame = doc.createElement('div');
    frame.id = 'suriGroupFrame';
    frame.hidden = true;
    frame.innerHTML = '<span class="suri-gtag"></span>' +
      '<i class="suri-gh" data-gh="nw"></i><i class="suri-gh" data-gh="ne"></i>' +
      '<i class="suri-gh" data-gh="se"></i><i class="suri-gh" data-gh="sw"></i>' +
      '<i class="suri-gh suri-gh-rot" data-gh="rot"></i>';
    w.appendChild(frame);
    return frame;
  }

  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  function boxOf(el) {
    var w = num(el.style.width) || el.offsetWidth || 0;
    var h = num(el.style.height) || el.offsetHeight || 0;
    var left = num(el.style.left), top = num(el.style.top);
    var tr = String(el.style.translate || '').trim().split(/[ ,]+/);
    if (tr.length === 2) { left += num(tr[0]); top += num(tr[1]); }
    return { el: el, w: w, h: h, left: left, top: top, rot: (num(el.dataset.rot) || 0) * Math.PI / 180, cx: left + w / 2, cy: top + h / 2 };
  }
  function cornersOf(b) {
    var c = Math.cos(b.rot), s = Math.sin(b.rot), hw = b.w / 2, hh = b.h / 2;
    var pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]], out = [];
    for (var i = 0; i < 4; i++) out.push({ x: b.cx + pts[i][0] * c - pts[i][1] * s, y: b.cy + pts[i][0] * s + pts[i][1] * c });
    return out;
  }
  function bboxOf(boxes) {
    var minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    boxes.forEach(function (b) {
      cornersOf(b).forEach(function (p) {
        if (p.x < minX) minX = p.x; if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x; if (p.y > maxY) maxY = p.y;
      });
    });
    return { left: minX, top: minY, width: maxX - minX, height: maxY - minY };
  }

  function refreshFrame() {
    var f = ensureFrame();
    if (!f) return;
    var sel = selectedEl();
    var g = groupOf(sel);
    if (!g) { f.hidden = true; f.style.transform = ''; return; }
    var z = zoomNow();
    var boxes = g.map(boxOf);
    var n = boxes.length;
    /* 그룹의 기준 각도 = 레이어 기울기의 평균. 테두리도 그 각도로 함께 돌아간다. */
    var ang = 0;
    for (var i = 0; i < n; i++) ang += boxes[i].rot;
    ang /= n;
    var G = { x: 0, y: 0 };
    for (var k = 0; k < n; k++) { G.x += boxes[k].cx; G.y += boxes[k].cy; }
    G.x /= n; G.y /= n;
    var ca = Math.cos(-ang), sa = Math.sin(-ang);
    var minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    for (var j = 0; j < n; j++) {
      cornersOf(boxes[j]).forEach(function (p) {
        var dx = p.x - G.x, dy = p.y - G.y;
        var lx = dx * ca - dy * sa, ly = dx * sa + dy * ca;
        if (lx < minX) minX = lx; if (ly < minY) minY = ly;
        if (lx > maxX) maxX = lx; if (ly > maxY) maxY = ly;
      });
    }
    var pad = 5 / z;
    var W = (maxX - minX) + pad * 2, H = (maxY - minY) + pad * 2;
    var lcx = (minX + maxX) / 2, lcy = (minY + maxY) / 2;
    var cw = Math.cos(ang), sw = Math.sin(ang);
    var wx = G.x + lcx * cw - lcy * sw, wy = G.y + lcx * sw + lcy * cw;
    f.style.setProperty('--gz', String(z));
    f.style.left = (wx - W / 2) + 'px';
    f.style.top = (wy - H / 2) + 'px';
    f.style.width = W + 'px';
    f.style.height = H + 'px';
    f.style.transform = 'rotate(' + (ang * 180 / Math.PI) + 'deg)';
    f.style.setProperty('--grot', ang + 'rad');
    var tag = f.querySelector('.suri-gtag');
    if (tag) {
      var label = t('그룹');
      if (tag.textContent !== label) tag.textContent = label;
    }
    f.hidden = false;
  }

  /* ------------------------------------------------------- 그룹 변형(제스처) */
  var gest = null;

  function startGesture(e, mode) {
    var sel = selectedEl();
    var g = groupOf(sel);
    if (!g) return false;
    var w = worldEl();
    var wr = w.getBoundingClientRect();
    var z = zoomNow();
    var boxes = g.map(boxOf);
    var G = { x: 0, y: 0 };
    boxes.forEach(function (b) { G.x += b.cx; G.y += b.cy; });
    G.x /= boxes.length; G.y /= boxes.length;
    var wp = { x: (e.clientX - wr.left) / z, y: (e.clientY - wr.top) / z };
    var dx0 = wp.x - G.x, dy0 = wp.y - G.y;
    gest = {
      mode: mode, boxes: boxes, G: G, z: z, pid: e.pointerId,
      sx: e.clientX, sy: e.clientY, a0: Math.atan2(dy0, dx0),
      d0: Math.max(6, Math.hypot(dx0, dy0)), da: 0, f: 1, moved: false, raf: 0
    };
    /* 회전은 그룹 중심에서 손가락이 만드는 각도, 크기는 중심에서의 거리 비율로 계산한다. */
    return true;
  }

  function applyGesture() {
    if (!gest) return;
    gest.raf = 0;
    var G = gest.G;
    var cosr = Math.cos(gest.da), sinr = Math.sin(gest.da);
    gest.boxes.forEach(function (b) {
      var dx = b.cx - G.x, dy = b.cy - G.y, rot = b.rot, k = 1;
      if (gest.mode === 'rot') {
        var nx = dx * cosr - dy * sinr, ny = dx * sinr + dy * cosr;
        dx = nx; dy = ny; rot = b.rot + gest.da;
      } else if (gest.mode === 'scale') {
        dx *= gest.f; dy *= gest.f; k = gest.f;
      }
      var w = Math.max(6, b.w * k), h = Math.max(3, b.h * k);
      var cx = G.x + dx, cy = G.y + dy;
      b.el.style.width = w + 'px';
      b.el.style.height = h + 'px';
      b.el.style.left = (cx - w / 2) + 'px';
      b.el.style.top = (cy - h / 2) + 'px';
      b.el.style.translate = '';
      if (gest.mode === 'rot') b.el.dataset.rot = String(rot * 180 / Math.PI);
      b.el.style.transform = 'rotate(' + (rot * 180 / Math.PI) + 'deg)';
    });
    if (gest.mode !== 'move') syncHandles();
    refreshFrame();
  }

  function scheduleGesture() { if (gest && !gest.raf) gest.raf = requestAnimationFrame(applyGesture); }

  function syncHandles() {
    var z = zoomNow();
    if (!gest) return;
    gest.boxes.forEach(function (b) {
      try { window.suriBrowSelection && window.suriBrowSelection.update && window.suriBrowSelection.update(b.el, z); } catch (e) {}
    });
  }

  function moveGesture(e) {
    if (!gest || e.pointerId !== gest.pid) return;
    var z = gest.z;
    if (gest.mode === 'rot') {
      var w = worldEl().getBoundingClientRect();
      var wp = { x: (e.clientX - w.left) / z, y: (e.clientY - w.top) / z };
      var a = Math.atan2(wp.y - gest.G.y, wp.x - gest.G.x);
      gest.da = a - gest.a0;
      /* -180~180 사이로 접어 두어 한 바퀴 돌아도 값이 튀지 않게 한다 */
      while (gest.da > Math.PI) gest.da -= Math.PI * 2;
      while (gest.da < -Math.PI) gest.da += Math.PI * 2;
      gest.moved = true;
      scheduleGesture();
      return;
    }
    if (gest.mode === 'scale') {
      var w2 = worldEl().getBoundingClientRect();
      var p = { x: (e.clientX - w2.left) / z, y: (e.clientY - w2.top) / z };
      var proj = (p.x - gest.G.x) * gest.ux + (p.y - gest.G.y) * gest.uy;
      var f = proj / Math.max(6, gest.d0);
      gest.f = Math.max(0.18, Math.min(8, f));
      gest.moved = true;
      scheduleGesture();
      return;
    }
    var dx = (e.clientX - gest.sx) / z, dy = (e.clientY - gest.sy) / z;
    if (Math.abs(e.clientX - gest.sx) + Math.abs(e.clientY - gest.sy) > 3) gest.moved = true;
    var G = gest.G;
    gest.boxes.forEach(function (b) {
      var cx = b.cx + dx, cy = b.cy + dy;
      b.el.style.left = (cx - b.w / 2) + 'px';
      b.el.style.top = (cy - b.h / 2) + 'px';
    });
    refreshFrame();
  }

  function endGesture(e) {
    if (!gest) return;
    if (e && e.pointerId !== undefined && e.pointerId !== gest.pid) return;
    if (gest.raf) { cancelAnimationFrame(gest.raf); applyGesture(); }
    gest.boxes.forEach(function (b) { b.el.style.translate = ''; });
    gest = null;
    syncHandlesAll();
    refreshFrame();
  }

  function syncHandlesAll() {
    var z = zoomNow();
    browEls().forEach(function (el) {
      try { window.suriBrowSelection && window.suriBrowSelection.update && window.suriBrowSelection.update(el, z); } catch (e) {}
    });
  }

  /* ------------------------------------------------------------- 포인터 훅 */
  function onDown(e) {
    if (e.button !== undefined && e.button > 0) return;
    var target = e.target;
    if (!target || !target.closest) return;

    var gh = target.closest('#suriGroupFrame .suri-gh');
    if (gh) {
      window.suriBeforeSeparation && window.suriBeforeSeparation();
      var mode = gh.dataset.gh === 'rot' ? 'rot' : 'scale';
      if (!startGesture(e, mode)) return;
      if (mode === 'scale') {
        var z = gest.z, wr = worldEl().getBoundingClientRect();
        var p = { x: (e.clientX - wr.left) / z, y: (e.clientY - wr.top) / z };
        var ux = p.x - gest.G.x, uy = p.y - gest.G.y;
        var len = Math.max(6, Math.hypot(ux, uy));
        gest.d0 = len; gest.ux = ux / len; gest.uy = uy / len;
      }
      try { gh.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault(); e.stopPropagation();
      return;
    }

    var brow = target.closest('#world > .brow');
    if (brow && brow.dataset.group && groupOf(brow)) {
      /* 묶인 레이어를 누르면 그 레이어를 선택하고, 끌면 그룹 전체가 움직인다. */
      if (!brow.classList.contains('selected')) {
        if (typeof window.suriSelectBrow === 'function') window.suriSelectBrow(brow);
        else brow.classList.add('selected');
      }
      if (!startGesture(e, 'move')) return;
      try { brow.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault(); e.stopPropagation();
      return;
    }
  }

  function onMove(e) { if (gest && e.pointerId === gest.pid) { e.preventDefault(); moveGesture(e); } }
  function onUp(e) { if (gest && e.pointerId === gest.pid) endGesture(e); }

  /* --------------------------------------------------------- 레이어 창 UI */
  function groupList() {
    var map = {}, order = [];
    browEls().forEach(function (el) {
      var g = el.dataset.group;
      if (!g) return;
      if (!map[g]) { map[g] = []; order.push(g); }
      map[g].push(el);
    });
    /* 한 개만 남은 그룹은 저절로 풀린다 */
    order.forEach(function (g) {
      if (map[g].length < 2) map[g].forEach(function (el) { delete el.dataset.group; });
    });
    var out = {};
    order.forEach(function (g) { if (map[g].length > 1) out[g] = map[g]; });
    return out;
  }

  function groupName(gid) {
    var n = parseInt(String(gid).replace(/[^0-9]/g, ''), 10);
    return t('그룹') + ' ' + (isFinite(n) && n > 0 ? n : 1);
  }

  function decorate() {
    var box = layersEl();
    if (!box) return;
    var groups = groupList();

    /* 이전 장식 제거 */
    [].forEach.call(box.querySelectorAll('[data-sg]'), function (n) { n.remove(); });
    [].forEach.call(box.querySelectorAll('.suri-grouped'), function (n) { n.classList.remove('suri-grouped'); });

    var rows = box.querySelectorAll('.layerrow[data-id]');
    var ids = [];
    for (var i = 0; i < rows.length; i++) ids.push(rows[i].dataset.id);
    /* 사라진 레이어는 고른 목록에서도 지운다 */
    picked.forEach(function (id) { if (ids.indexOf(id) < 0) picked.delete(id); });

    for (var j = 0; j < rows.length; j++) {
      var row = rows[j], el = byId(row.dataset.id);
      if (!el || !canGroup(el)) continue;
      if (el.dataset.group && groups[el.dataset.group]) {
        row.classList.add('suri-grouped');
        var chip = doc.createElement('span');
        chip.className = 'suri-gchip';
        chip.setAttribute('data-sg', '');
        chip.textContent = groupName(el.dataset.group);
        row.appendChild(chip);
      }
      var pick = doc.createElement('span');
      pick.className = 'suri-pick' + (picked.has(el.dataset.id) ? ' on' : '');
      pick.setAttribute('data-sg', '');
      pick.setAttribute('data-pick', el.dataset.id);
      pick.setAttribute('role', 'button');
      pick.setAttribute('tabindex', '0');
      pick.setAttribute('aria-label', t('묶을 레이어 고르기'));
      pick.textContent = picked.has(el.dataset.id) ? '✓' : '+';
      row.appendChild(pick);
    }

    /* 순서 바꾸기 버튼 줄(.layer-controls) 아래에 한 줄을 더 붙인다.
       따로 띄운 막대를 쓰면 레이어 줄을 가리므로, 이미 늘 보이는 그 줄 안에 넣는다. */
    var ctl = box.querySelector('.layer-controls');
    if (ctl) {
      var hint = doc.createElement('span');
      hint.className = 'suri-ghint';
      hint.setAttribute('data-sg', '');
      hint.textContent = picked.size >= 2 ? t('묶으면 함께 움직여요') : (groupOf(selectedEl()) ? t('묶인 레이어는 함께 움직여요') : t('레이어 2개를 골라 묶으세요'));
      var gbtn = doc.createElement('button');
      gbtn.type = 'button';
      gbtn.setAttribute('data-sgroup', '');
      gbtn.setAttribute('data-sg', '');
      gbtn.textContent = t('묶기') + (picked.size ? ' (' + picked.size + ')' : '');
      gbtn.disabled = picked.size < 2;
      var ubtn = doc.createElement('button');
      ubtn.type = 'button';
      ubtn.setAttribute('data-sungroup', '');
      ubtn.setAttribute('data-sg', '');
      ubtn.textContent = t('풀기');
      ubtn.disabled = !groupOf(selectedEl());
      ctl.appendChild(hint);
      ctl.appendChild(gbtn);
      ctl.appendChild(ubtn);
    }
  }

  function nextGid() {
    var max = 0;
    browEls().forEach(function (el) {
      var g = el.dataset.group;
      if (!g) return;
      var n = parseInt(String(g).replace(/[^0-9]/g, ''), 10);
      if (isFinite(n) && n > max) max = n;
    });
    seq = Math.max(seq, max);
    return 'g' + (++seq);
  }

  function createGroup() {
    var list = [];
    picked.forEach(function (id) { var el = byId(id); if (el && canGroup(el)) list.push(el); });
    if (list.length < 2) return;
    window.suriBeforeSeparation && window.suriBeforeSeparation();
    var gid = nextGid();
    list.forEach(function (el) { el.dataset.group = gid; });
    picked.clear();
    if (typeof window.suriSelectBrow === 'function') window.suriSelectBrow(list[list.length - 1]);
    decorate();
    refreshFrame();
  }

  function ungroupSelected() {
    var g = groupOf(selectedEl());
    if (!g) return;
    window.suriBeforeSeparation && window.suriBeforeSeparation();
    g.forEach(function (el) { delete el.dataset.group; });
    decorate();
    refreshFrame();
  }

  function togglePick(id) {
    if (!id) return;
    if (picked.has(id)) picked.delete(id); else picked.add(id);
  }

  function onClick(e) {
    var box = layersEl();
    if (!box || !e.target || !e.target.closest) return;
    var pick = e.target.closest('[data-pick]');
    if (pick) {
      e.preventDefault();
      togglePick(pick.dataset.pick);
      decorate();
      refreshFrame();
      return;
    }
    if (e.target.closest('[data-sgroup]')) { e.preventDefault(); e.stopPropagation(); createGroup(); return; }
    if (e.target.closest('[data-sungroup]')) { e.preventDefault(); e.stopPropagation(); ungroupSelected(); return; }
  }

  /* 선택이 바뀌면 그룹 테두리도 따라 바뀐다 */
  function watchSelection() {
    var w = worldEl();
    if (!w || w.__suriGroupSelWatched) return;
    w.__suriGroupSelWatched = 1;
    var pending = 0;
    new MutationObserver(function () {
      if (pending) return;
      pending = setTimeout(function () { pending = 0; refreshFrame(); decorate(); }, 0);
    }).observe(w, { attributes: true, attributeFilter: ['class'], subtree: true });
    doc.addEventListener('pointerup', function () { setTimeout(refreshFrame, 0); }, true);
  }

  function boot() {
    injectStyle();
    var box = layersEl();
    if (box && !box.__suriGroupClk) {
      box.__suriGroupClk = 1;
      box.addEventListener('click', onClick, false);
    }
    doc.addEventListener('pointerdown', onDown, true);
    doc.addEventListener('pointermove', onMove, true);
    doc.addEventListener('pointerup', onUp, true);
    doc.addEventListener('pointercancel', onUp, true);
    doc.addEventListener('lostpointercapture', onUp, true);
    /* 상단 편집줄의 미세 이동 화살표는 묶인 레이어를 통째로 옮긴다 */
    var edit = doc.getElementById('editbar');
    if (edit && !edit.__suriGroupNudge) {
      edit.__suriGroupNudge = 1;
      edit.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-n]');
        if (!b) return;
        var g = groupOf(selectedEl());
        if (!g) return;
        var xy = b.dataset.n.split(','), dx = Number(xy[0]) || 0, dy = Number(xy[1]) || 0;
        window.suriBeforeSeparation && window.suriBeforeSeparation();
        g.forEach(function (el) {
          el.style.left = (num(el.style.left) + dx) + 'px';
          el.style.top = (num(el.style.top) + dy) + 'px';
        });
        e.preventDefault(); e.stopPropagation();
        refreshFrame();
      }, true);
    }
    watchSelection();
    window.suriComboDecor = function () { decorate(); refreshFrame(); };
    decorate();
    refreshFrame();
    if (doc.getElementById('dark1-brow-theme')) doc.documentElement.classList.add('suri-theme-dark');
    doc.addEventListener('assifit:langchange', function () { decorate(); refreshFrame(); });
    window.addEventListener('resize', function () { refreshFrame(); });
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
