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
    /* v20.20 ── 레이어 창 아래 버튼: 이동 4개(3칸씩) + 묶기·풀기·조합 저장(4칸씩) */
    '.layer-controls{grid-template-columns:repeat(12,1fr)!important}',
    '.layer-controls [data-move]{grid-column:span 3}',
    '.layer-controls [data-sgroup],.layer-controls [data-sungroup],.layer-controls [data-savecombo]{grid-column:span 4;height:30px!important;min-width:0!important;padding:0 4px!important;font:700 11.5px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif!important;border-radius:9px!important;line-height:28px!important}',
    '#layers .layer-controls [data-sgroup]{border-color:#F06292!important;background:#F06292!important;color:#fff!important}',
    '#layers .layer-controls [data-savecombo]{border:1px solid rgba(240,98,146,.55)!important;background:#fff!important;color:#d94f7c!important}',
    '.layer-controls [data-sgroup]:disabled,.layer-controls [data-sungroup]:disabled,.layer-controls [data-savecombo]:disabled{opacity:.4!important}',
    'html.suri-theme-dark .layer-controls .suri-ghint{color:#8B9098}',
    'html.suri-theme-dark #layers .layer-controls [data-sungroup]{background:#1C1C1E!important;color:#EDEDEF!important;border-color:rgba(255,255,255,.16)!important}',
    'html.suri-theme-dark #layers .layer-controls [data-savecombo]{background:#1C1C1E!important;color:#F06292!important;border-color:rgba(240,98,146,.55)!important}',
    /* v20.20 ── 조합 저장 창 */
    '#suriComboBackdrop{position:fixed;inset:0;z-index:2147483500;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box}',
    '#suriComboDialog{width:100%;max-width:340px;max-height:calc(100dvh - 32px);overflow-y:auto;background:#fff;color:#2b2426;border:1px solid #f0e3e8;border-radius:20px;padding:16px 16px 14px;box-shadow:0 18px 50px rgba(0,0,0,.25);font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;box-sizing:border-box}',
    '#suriComboDialog h3{margin:0 0 12px;font-size:16px;font-weight:800;letter-spacing:-.3px;color:#2b2426}',
    '#suriComboDialog .suri-cb-field{display:block;margin:0 0 10px}',
    '#suriComboDialog .suri-cb-field>span:first-child{display:block;margin:0 0 5px;font-size:11px;font-weight:700;color:#9a8b91}',
    '#suriComboDialog input[type="text"]{width:100%;height:40px;box-sizing:border-box;border:1px solid #ead8de;border-radius:11px;background:#fdf8fa;color:#2b2426;font-size:14px;font-weight:700;padding:0 11px;outline:none}',
    '#suriComboDialog input[type="text"]:focus{border-color:#F06292;background:#fff}',
    '#suriComboDialog .suri-cb-selectwrap{position:relative;display:block}',
    '#suriComboDialog select{appearance:none;-webkit-appearance:none;width:100%;height:40px;box-sizing:border-box;border:1px solid #ead8de;border-radius:11px;background:#fdf8fa;color:#2b2426;font-size:13px;font-weight:700;padding:0 34px 0 11px;outline:none}',
    '#suriComboDialog .suri-cb-selectwrap i{position:absolute;right:15px;top:50%;width:7px;height:7px;margin-top:-5px;border-right:1.8px solid #b09aa3;border-bottom:1.8px solid #b09aa3;transform:rotate(45deg);pointer-events:none}',
    '#suriComboDialog .suri-cb-summary{border:1px solid #f2e4e9;background:#fdf8fa;border-radius:12px;padding:9px 10px;margin:4px 0 12px}',
    '#suriComboDialog .suri-cb-sumh{margin:0 0 6px;font-size:10.5px;font-weight:800;color:#9a8b91}',
    '#suriComboDialog .suri-cb-summary ul{list-style:none;margin:0;padding:0;display:grid;gap:5px}',
    '#suriComboDialog .suri-cb-summary li{display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:600;color:#4a3d42;min-width:0}',
    '#suriComboDialog .suri-cb-summary li i{flex:0 0 auto;width:12px;height:12px;border-radius:50%;border:1px solid #dccbd1;background:#fff;box-sizing:border-box}',
    '#suriComboDialog .suri-cb-summary li i.orig{background:repeating-linear-gradient(45deg,#e6dde0 0 2px,#fff 2px 4px)}',
    '#suriComboDialog .suri-cb-summary li span{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#suriComboDialog .suri-cb-summary li em{flex:0 0 auto;font-style:normal;color:#9a8b91}',
    '#suriComboDialog .suri-cb-note{margin:7px 0 0;font-size:10px;line-height:1.35;color:#9a8b91}',
    '#suriComboDialog .suri-cb-actions{display:flex;gap:8px}',
    '#suriComboDialog .suri-cb-actions button{flex:1 1 0;height:42px;border-radius:12px;font-size:13.5px;font-weight:800;cursor:pointer}',
    '#suriComboDialog #suriComboCancel{border:1px solid #ead8de;background:#fff;color:#7d6c73}',
    '#suriComboDialog #suriComboSave{border:0;background:#F06292;color:#fff}',
    'html.suri-theme-dark #suriComboDialog{background:#1C1C1E;color:#EDEDEF;border-color:rgba(255,255,255,.12)}',
    'html.suri-theme-dark #suriComboDialog h3{color:#EDEDEF}',
    'html.suri-theme-dark #suriComboDialog .suri-cb-field>span:first-child,html.suri-theme-dark #suriComboDialog .suri-cb-sumh{color:#8B9098}',
    'html.suri-theme-dark #suriComboDialog input[type="text"],html.suri-theme-dark #suriComboDialog select{background:#26262A;border-color:rgba(255,255,255,.16);color:#EDEDEF}',
    'html.suri-theme-dark #suriComboDialog .suri-cb-summary{background:#26262A;border-color:rgba(255,255,255,.1)}',
    'html.suri-theme-dark #suriComboDialog .suri-cb-summary li{color:#D6D9DE}',
    'html.suri-theme-dark #suriComboDialog .suri-cb-summary li i{border-color:rgba(255,255,255,.3);background:#26262A}',
    'html.suri-theme-dark #suriComboDialog .suri-cb-summary li i.orig{background:repeating-linear-gradient(45deg,#4a4a50 0 2px,#26262A 2px 4px)}',
    'html.suri-theme-dark #suriComboDialog #suriComboCancel{background:#26262A;border-color:rgba(255,255,255,.16);color:#C9CDD4}',
    /* v20.20 ── 기법 줄 안의 조합 카드 */
    '#rail .combo-card{position:relative}',
    '#rail .combo-card .mini,#rail .combo-mini{position:relative}',
    '#rail .combo-badge{position:absolute;left:7px;top:7px;z-index:2;font:700 9px/1 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;padding:3px 5px;border-radius:6px;background:#F06292;color:#fff;white-space:nowrap;letter-spacing:-.2px}',
    '#rail .combo-dots{position:absolute;right:6px;bottom:5px;z-index:2;display:flex;padding-left:3px}',
    '#rail .combo-dots i{width:10px;height:10px;border-radius:50%;border:1.5px solid #fff;box-sizing:border-box;margin-left:-3px}',
    '#rail .combo-dots i.orig{background:repeating-linear-gradient(45deg,#d9d9d9 0 2px,#fff 2px 4px)}',
    '#rail .combo-del{position:absolute;right:2px;top:2px;z-index:3;width:20px;height:20px;border-radius:50%;background:rgba(255,255,255,.95);color:#d94f7c;font:700 13px/20px -apple-system,BlinkMacSystemFont,sans-serif;text-align:center;cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,.2);touch-action:manipulation}',
    'html.suri-theme-dark #rail .combo-del{background:#26262A;color:#F06292}',
    'html.suri-theme-dark #rail .combo-dots i{border-color:#141416}',
    '#suriComboToast{position:fixed;left:50%;top:16%;transform:translateX(-50%);z-index:2147483600;background:rgba(28,28,30,.94);color:#fff;font:700 12px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;padding:8px 14px;border-radius:999px;pointer-events:none;white-space:nowrap}'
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
      var sbtn = doc.createElement('button');
      sbtn.type = 'button';
      sbtn.setAttribute('data-savecombo', '');
      sbtn.setAttribute('data-sg', '');
      sbtn.textContent = t('조합 저장');
      sbtn.disabled = !groupOf(selectedEl());
      ctl.appendChild(hint);
      ctl.appendChild(gbtn);
      ctl.appendChild(ubtn);
      ctl.appendChild(sbtn);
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
    var sb = e.target.closest('[data-savecombo]');
    if (sb) { e.preventDefault(); e.stopPropagation(); if (!sb.disabled) openSaveModal(); return; }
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

  /* ============================================ v20.20 조합(콤보) 저장 · 불러오기 */
  var COMBO_KEY = 'hwajang-brow-saved-combos-v1';
  window.suriSavedComboKey = COMBO_KEY;

  function round4(v) { return Math.round(v * 10000) / 10000; }
  function readCombos() {
    try {
      var v = JSON.parse(localStorage.getItem(COMBO_KEY) || '{}');
      return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
    } catch (e) { return {}; }
  }
  function writeCombos(all) {
    try { localStorage.setItem(COMBO_KEY, JSON.stringify(all)); return true; }
    catch (e) { alert(t('조합을 저장하지 못했어요. 저장 공간을 확인해 주세요.')); return false; }
  }
  function combosFor(design) {
    var all = readCombos(), list = all[design];
    return Array.isArray(list) ? list : [];
  }
  function findCombo(id) {
    var all = readCombos();
    for (var d in all) {
      if (!Object.prototype.hasOwnProperty.call(all, d)) continue;
      var list = all[d];
      if (!Array.isArray(list)) continue;
      for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === id) return { design: d, combo: list[i], list: list };
    }
    return null;
  }
  function makeComboId() { return 'c' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }
  function designOptions() {
    var base = (typeof window.suriPersonalDesigns === 'function') ? window.suriPersonalDesigns() : ['기본형', '일자형', '세미아치', '아치형', '각진아치'];
    var label = function (d) { try { return (typeof window.suriPersonalDesignLabel === 'function') ? window.suriPersonalDesignLabel(d) : d; } catch (e) { return d; } };
    var out = base.map(function (d) { return { value: d, label: label(d) }; });
    out.push({ value: '남자 결눈썹', label: '남자 결눈썹' });
    out.push({ value: '남자 화장눈썹', label: '남자 화장눈썹' });
    return out;
  }
  function comboToast(msg) {
    var old = doc.getElementById('suriComboToast');
    if (old) old.remove();
    var n = doc.createElement('div');
    n.id = 'suriComboToast';
    n.setAttribute('role', 'status');
    n.textContent = msg;
    doc.body.appendChild(n);
    setTimeout(function () { if (n.parentNode) n.remove(); }, 2200);
  }

  function openSaveModal() {
    var sel = selectedEl();
    var g = groupOf(sel);
    if (!g || g.length < 2) return;
    var old = doc.getElementById('suriComboBackdrop');
    if (old) old.remove();
    var options = designOptions();
    var firstName = g[0].dataset.name || '';
    var prefix = firstName.split(' · ')[0] || '';
    var preferred = '';
    for (var i = 0; i < options.length; i++) if (options[i].value === prefix) preferred = prefix;
    if (!preferred) {
      var cur = window.__suriCurrentDesign || '';
      for (var j = 0; j < options.length; j++) if (options[j].value === cur) preferred = cur;
    }
    if (!preferred) preferred = options.length ? options[0].value : '기본형';

    var back = doc.createElement('div');
    back.id = 'suriComboBackdrop';
    back.innerHTML =
      '<div id="suriComboDialog" role="dialog" aria-modal="true" aria-labelledby="suriComboTitle">' +
        '<h3 id="suriComboTitle">' + t('조합 저장') + '</h3>' +
        '<label class="suri-cb-field" for="suriComboName"><span>' + t('기법 이름') + '</span>' +
          '<input id="suriComboName" type="text" maxlength="30" autocomplete="off" placeholder="' + t('예: 자연 콤보1') + '"></label>' +
        '<label class="suri-cb-field" for="suriComboDesign"><span>' + t('저장할 디자인') + '</span>' +
          '<span class="suri-cb-selectwrap"><select id="suriComboDesign"></select><i aria-hidden="true"></i></span></label>' +
        '<div class="suri-cb-summary"><div class="suri-cb-sumh">' + t('묶인 레이어') + ' (' + g.length + ')</div><ul id="suriComboSummary"></ul>' +
          '<p class="suri-cb-note">' + t('겹침 위치·크기·각도 비율도 함께 저장돼요') + '</p></div>' +
        '<div class="suri-cb-actions"><button type="button" id="suriComboCancel">' + t('취소') + '</button>' +
          '<button type="button" id="suriComboSave">' + t('저장') + '</button></div>' +
      '</div>';
    doc.body.appendChild(back);

    var selEl = back.querySelector('#suriComboDesign');
    options.forEach(function (o) {
      var opt = doc.createElement('option');
      opt.value = o.value;
      opt.textContent = t(o.label);
      selEl.appendChild(opt);
    });
    selEl.value = preferred;
    var sum = back.querySelector('#suriComboSummary');
    g.forEach(function (el) {
      var li = doc.createElement('li');
      var color = el.dataset.color || el.dataset.browColor || '';
      var dot = doc.createElement('i');
      if (color) dot.style.background = color; else dot.className = 'orig';
      var nm = doc.createElement('span'); nm.textContent = el.dataset.name || '';
      var em = doc.createElement('em'); em.textContent = (el.dataset.intensity || '100') + '%';
      li.appendChild(dot); li.appendChild(nm); li.appendChild(em);
      sum.appendChild(li);
    });
    var nameEl = back.querySelector('#suriComboName');
    var close = function () { back.remove(); doc.removeEventListener('keydown', onKey, true); };
    var onKey = function (e) { if (e.key === 'Escape') { e.preventDefault(); close(); } };
    doc.addEventListener('keydown', onKey, true);
    back.addEventListener('pointerdown', function (e) { if (e.target === back) close(); });
    back.querySelector('#suriComboCancel').onclick = close;
    back.querySelector('#suriComboSave').onclick = function () {
      var name = (nameEl.value || '').trim();
      if (!name) { nameEl.focus(); alert(t('기법 이름을 입력해 주세요.')); return; }
      var design = selEl.value || preferred;
      saveComboFromGroup(name, design, g);
      close();
    };
    setTimeout(function () { try { nameEl.focus(); } catch (e) {} }, 30);
  }

  function saveComboFromGroup(name, design, g) {
    var boxes = g.map(boxOf);
    var n = boxes.length;
    var G = { x: 0, y: 0 }, anchor = 0, meanRot = 0;
    boxes.forEach(function (b) { G.x += b.cx; G.y += b.cy; anchor += b.w; meanRot += b.rot; });
    G.x /= n; G.y /= n; anchor = Math.max(1, anchor / n); meanRot /= n;
    var layers = [];
    boxes.forEach(function (b) {
      var el = b.el;
      layers.push({
        name: el.dataset.name || '생성 눈썹',
        src: el.dataset.src || '',
        color: el.dataset.color || el.dataset.browColor || '',
        intensity: el.dataset.intensity || '100',
        imgScale: +(el.dataset.imgscale || 1) || 1,
        flip: el.dataset.flip === '1' ? '1' : '0',
        dAngle: round4((b.rot - meanRot) * 180 / Math.PI),
        dx: round4((b.cx - G.x) / anchor),
        dy: round4((b.cy - G.y) / anchor),
        w: round4(b.w / anchor),
        h: round4(b.h / anchor)
      });
    });
    var all = readCombos();
    var list = Array.isArray(all[design]) ? all[design].slice() : [];
    var same = -1;
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].name === name) { same = i; break; }
    if (same >= 0) {
      if (!confirm(t('같은 이름의 조합이 이미 있어요. 덮어쓸까요?'))) return;
      list.splice(same, 1);
    }
    list.unshift({ id: makeComboId(), name: name, design: design, savedAt: Date.now(), layers: layers });
    all[design] = list;
    if (writeCombos(all)) {
      comboToast(t('조합을 저장했어요'));
      if (typeof window.suriRefreshRail === 'function') { try { window.suriRefreshRail(); } catch (e) {} }
    }
  }

  function deleteCombo(id) {
    var found = findCombo(id);
    if (!found) return;
    if (!confirm(t('“{name}” 조합을 삭제할까요?', { name: found.combo.name }))) return;
    var all = readCombos();
    var list = Array.isArray(all[found.design]) ? all[found.design] : [];
    all[found.design] = list.filter(function (c) { return !c || c.id !== id; });
    if (writeCombos(all)) {
      if (typeof window.suriRefreshRail === 'function') { try { window.suriRefreshRail(); } catch (e) {} }
    }
  }

  /* 저장된 색으로 레이어 이미지를 물들인다(컬러 패널의 tintBrow와 같은 계산). */
  function tintLayer(el, hex) {
    if (!hex || !el) return;
    var img = el.querySelector('img');
    if (!img) return;
    el.dataset.color = hex;
    el.dataset.browColor = hex;
    var source = el.dataset.src || img.getAttribute('src') || '';
    var m = /^#?([0-9a-fA-F]{6})$/.exec(String(hex).trim());
    if (!source || !m) return;
    var v = m[1], tr = parseInt(v.slice(0, 2), 16), tg = parseInt(v.slice(2, 4), 16), tb = parseInt(v.slice(4, 6), 16);
    var src = new Image();
    src.onload = function () {
      if (el.dataset.browColor !== hex) return;
      try {
        var cv = doc.createElement('canvas'); cv.width = src.naturalWidth; cv.height = src.naturalHeight;
        var ctx = cv.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(src, 0, 0);
        var data = ctx.getImageData(0, 0, cv.width, cv.height), p = data.data;
        var patch = (window.suriExistingLayerEditor && window.suriExistingLayerEditor.patchFor) ? window.suriExistingLayerEditor.patchFor(el.dataset.name) : null;
        for (var i = 0; i < p.length; i += 4) {
          if (!p[i + 3]) continue;
          var lum = (.299 * p[i] + .587 * p[i + 1] + .114 * p[i + 2]) / 255, detail = .72 + .28 * lum;
          var weight = patch ? patch.tintWeights[i / 4] / 255 : 1;
          p[i] += (tr * detail - p[i]) * weight;
          p[i + 1] += (tg * detail - p[i + 1]) * weight;
          p[i + 2] += (tb * detail - p[i + 2]) * weight;
        }
        ctx.putImageData(data, 0, 0);
        img.src = cv.toDataURL('image/png');
      } catch (e) {}
    };
    src.src = source;
  }

  function buildComboCard(combo) {
    var btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'card tech-card combo-card';
    btn.dataset.comboId = combo.id;
    btn.dataset.name = combo.name || '';
    var mini = doc.createElement('div');
    mini.className = 'mini combo-mini';
    var layers = Array.isArray(combo.layers) ? combo.layers : [];
    layers.slice(0, 4).forEach(function (L) {
      if (!L || !L.src) return;
      var im = doc.createElement('img');
      im.src = L.src;
      im.alt = '';
      im.draggable = false;
      var ox = (L.dx || 0) * 34, oy = (L.dy || 0) * 34;
      im.style.cssText = 'position:absolute;left:50%;top:50%;width:76%;height:58px;object-fit:contain;pointer-events:none;transform:translate(-50%,-50%) translate(' + ox.toFixed(1) + 'px,' + oy.toFixed(1) + 'px);';
      mini.appendChild(im);
    });
    var dots = doc.createElement('div');
    dots.className = 'combo-dots';
    layers.forEach(function (L) {
      if (!L) return;
      var d = doc.createElement('i');
      if (L.color) d.style.background = L.color; else d.className = 'orig';
      dots.appendChild(d);
    });
    mini.appendChild(dots);
    var badge = doc.createElement('b');
    badge.className = 'combo-badge';
    badge.textContent = t('콤보');
    mini.appendChild(badge);
    btn.appendChild(mini);
    var sm = doc.createElement('small');
    sm.textContent = combo.name || t('콤보');
    btn.appendChild(sm);
    var del = doc.createElement('span');
    del.className = 'combo-del';
    del.setAttribute('role', 'button');
    del.setAttribute('aria-label', t('조합 삭제'));
    del.textContent = '×';
    btn.appendChild(del);
    return btn;
  }

  window.suriRenderCombos = function (railEl, design) {
    if (!railEl || !design) return;
    var list = combosFor(design);
    if (!list.length) return;
    list.forEach(function (combo) {
      if (!combo || !Array.isArray(combo.layers) || !combo.layers.length) return;
      railEl.appendChild(buildComboCard(combo));
    });
  };

  function applyCombo(id) {
    var found = findCombo(id);
    if (!found) return;
    var combo = found.combo;
    var P = doc.getElementById('photo');
    if (!P || !P.src) { alert(t('먼저 사진을 불러와 주세요.')); return; }
    var stage = doc.getElementById('stage'), world = worldEl();
    if (!stage || !world) return;
    var layers = Array.isArray(combo.layers) ? combo.layers : [];
    if (!layers.length) return;
    var z = zoomNow();
    /* 기본 생성 위치(화면 가운데 위쪽 1/3)를 월드 좌표로 옮긴다 */
    var sr = stage.getBoundingClientRect(), wr = world.getBoundingClientRect();
    var screenCX = sr.left + sr.width * .5, screenCY = sr.top + sr.height / 3;
    var originX = wr.left + wr.width * .5, originY = wr.top + wr.height * .5;
    var localCenterX = world.clientWidth * .5 + (screenCX - originX) / z;
    var localCenterY = world.clientHeight * .5 + (screenCY - originY) / z;
    /* 정규화된 묶음 전체의 경계 상자 */
    var minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    layers.forEach(function (L) {
      if (!L) return;
      var ang = (+L.dAngle || 0) * Math.PI / 180, c = Math.cos(ang), s = Math.sin(ang);
      var hw = (+L.w || 0) / 2, hh = (+L.h || 0) / 2;
      [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].forEach(function (p) {
        var x = (+L.dx || 0) + p[0] * c - p[1] * s, y = (+L.dy || 0) + p[0] * s + p[1] * c;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      });
    });
    var bw = Math.max(0.05, maxX - minX);
    var S = ((stage.clientWidth * 0.40) / z) / bw;
    var ncx = (minX + maxX) / 2, ncy = (minY + maxY) / 2;
    try { if (typeof window.globalUndoSnapshotV185 === 'function') window.globalUndoSnapshotV185(); } catch (e) {}
    var touched = false, prevR = false;
    try { prevR = restoring; restoring = true; touched = true; } catch (e) {}
    var added = [];
    try {
      layers.forEach(function (L) {
        if (!L || !L.src) return;
        var w = Math.max(6, (+L.w || 0.3) * S), h = Math.max(3, (+L.h || 0.12) * S);
        var cx = localCenterX + ((+L.dx || 0) - ncx) * S, cy = localCenterY + ((+L.dy || 0) - ncy) * S;
        var el = window.addBrow({
          name: L.name || '생성 눈썹', src: L.src, color: L.color || '', intensity: String(L.intensity || 100),
          flip: String(L.flip) === '1', rot: +L.dAngle || 0, imgScale: +L.imgScale || 1,
          left: cx - w / 2, top: cy - h / 2, w: w, h: h, silent: true
        });
        if (!el) return;
        if (L.color && !/엠보/.test(L.name || '')) tintLayer(el, L.color);
        added.push(el);
      });
      if (added.length > 1) {
        var gid = nextGid();
        added.forEach(function (el) { el.dataset.group = gid; });
      }
    } finally {
      if (touched) { try { restoring = prevR; } catch (e) {} }
    }
    if (added.length) {
      var last = added[added.length - 1];
      if (typeof window.suriSelectBrow === 'function') window.suriSelectBrow(last);
      else last.classList.add('selected');
      decorate();
      refreshFrame();
    }
  }

  function installComboRailClick() {
    var railEl = doc.getElementById('rail');
    if (!railEl || railEl.__suriComboClick) return;
    railEl.__suriComboClick = 1;
    railEl.addEventListener('click', function (e) {
      var tgt = e.target;
      if (!tgt || !tgt.closest) return;
      var del = tgt.closest('.combo-del');
      if (del) {
        e.preventDefault(); e.stopPropagation();
        var card = del.closest('.combo-card');
        if (card) deleteCombo(card.dataset.comboId);
        return;
      }
      var c = tgt.closest('.combo-card');
      if (c) { e.preventDefault(); e.stopPropagation(); applyCombo(c.dataset.comboId); }
    }, true);
  }

  function boot() {
    injectStyle();
    installComboRailClick();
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
