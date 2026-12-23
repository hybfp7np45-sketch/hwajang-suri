/* 화장수리 · 눈썹 v20.3 — 눈썹 영역 조정 (area adjust) · A/B
 * window.SURI_AREA_SCHEME = 'A' → 기준점 8개 (원래 배치)
 * window.SURI_AREA_SCHEME = 'B' → 기준점 10개 (원장님이 사진에 찍어 준 배치)
 * ------------------------------------------------------------------
 * 눈썹을 선택하면 '눈썹 영역 조정' 버튼이 생기고, 누르면 눈썹 외곽이
 * 점선과 조절점으로 나타난다. 점을 끌면 외곽만 늘어나는 것이 아니라
 * 눈썹 결(속눈썹 한 올 한 올)이 새 모양에 맞춰 함께 휘어진다.
 *
 * 방식: 눈썹 아트워크(사진 PNG 또는 결 SVG)를 고해상도 캔버스에 한 번
 * 그려 두고, 외곽 조절점을 기준으로 TPS(얇은 판 스플라인) 변형장을 만든 뒤
 * 캔버스를 삼각 메쉬로 다시 그린다. 벡터·래스터 모두 같은 경로로 처리되고,
 * 좌우 눈썹은 각각 자기 dataset(areaSrc/areaPts)을 가지므로 따로 조정된다.
 * 원본 v20 모양은 '원본 복원'으로 되돌린다.
 */
(function () {
  'use strict';
  if (window.suriAreaV201) return;

  /* A/B: 점 배치만 다르고 나머지는 완전히 같다. */
  const SCHEME = String(window.SURI_AREA_SCHEME || 'A').toUpperCase() === 'B' ? 'B' : 'A';
  const PTS_N = SCHEME === 'B' ? 10 : 8;

  /* ---------------------------------------------------------------- utils */
  const doc = document;
  const $ = (s, r) => (r || doc).querySelector(s);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const num = (v, d) => (Number.isFinite(+v) ? +v : d);
  const parsePts = (s) => {
    try {
      const p = JSON.parse(s || 'null');
      if (Array.isArray(p) && p.length === PTS_N) return p.map((q) => [+q[0], +q[1]]);
    } catch (_) { /* ignore */ }
    return null;
  };

  /* ------------------------------------------------------- thin plate spline */
  const U = (r) => (r < 1e-9 ? 0 : r * r * Math.log(r));

  function solveLinear(A, b) {
    const n = b.length;
    for (let i = 0; i < n; i++) {
      let p = i;
      for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
      if (Math.abs(A[p][i]) < 1e-12) return null;
      if (p !== i) { const t = A[p]; A[p] = A[i]; A[i] = t; const tb = b[p]; b[p] = b[i]; b[i] = tb; }
      const piv = A[i][i];
      for (let r = i + 1; r < n; r++) {
        const f = A[r][i] / piv;
        if (!f) continue;
        for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
        b[r] -= f * b[i];
      }
    }
    const x = new Float64Array(n);
    for (let i = n - 1; i >= 0; i--) {
      let s = b[i];
      for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c];
      x[i] = s / A[i][i];
    }
    return x;
  }

  /* src/dst: 배열 [[x,y],...]  →  (x,y)=>[x',y'] */
  function makeTPS(src, dst) {
    const n = src.length, m = n + 3;
    const A = [];
    for (let i = 0; i < m; i++) A.push(new Float64Array(m));
    const bx = new Float64Array(m), by = new Float64Array(m);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) A[i][j] = U(Math.hypot(src[i][0] - src[j][0], src[i][1] - src[j][1]));
      A[i][n] = 1; A[i][n + 1] = src[i][0]; A[i][n + 2] = src[i][1];
      A[n][i] = 1; A[n + 1][i] = src[i][0]; A[n + 2][i] = src[i][1];
      bx[i] = dst[i][0]; by[i] = dst[i][1];
    }
    const wx = solveLinear(A.map((r) => Float64Array.from(r)), bx);
    const wy = solveLinear(A.map((r) => Float64Array.from(r)), by);
    if (!wx || !wy) return null;
    return (x, y) => {
      let u = 0, v = 0;
      for (let i = 0; i < n; i++) {
        const ui = U(Math.hypot(x - src[i][0], y - src[i][1]));
        u += wx[i] * ui; v += wy[i] * ui;
      }
      u += wx[n] + wx[n + 1] * x + wx[n + 2] * y;
      v += wy[n] + wy[n + 1] * x + wy[n + 2] * y;
      return [u, v];
    };
  }

  /* ------------------------------------------------------------- geometry */
  /* 눈썹 아트워크의 잉크(불투명 픽셀) 실루엣을 훑어 외곽 기준점 8개를 만든다. */
  function silhouette(ctx, W, H) {
    let data;
    try { data = ctx.getImageData(0, 0, W, H).data; } catch (_) { return null; }
    const top = new Int32Array(W).fill(-1), bot = new Int32Array(W).fill(-1);
    let minX = W, maxX = -1, minY = H, maxY = -1;
    for (let x = 0; x < W; x++) {
      for (let y = 0; y < H; y++) {
        if (data[(y * W + x) * 4 + 3] > 12) {
          if (top[x] < 0) top[x] = y;
          bot[x] = y;
        }
      }
      if (top[x] >= 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (top[x] < minY) minY = top[x];
        if (bot[x] > maxY) maxY = bot[x];
      }
    }
    if (maxX < minX || maxY < minY) return null;
    return { top, bot, minX, maxX, minY, maxY };
  }

  /* A안: v20.1의 8점 배치 (앞머리 1점 · 위 3점 · 꼬리 · 아래 3점) */
  function defaultPoints8(sil) {
    const { top, bot, minX, maxX } = sil;
    const span = Math.max(1, maxX - minX);
    const colOf = (nx) => clamp(Math.round(minX + nx * span), minX, maxX);
    const near = (x) => { // 잉크가 있는 가장 가까운 열
      for (let d = 0; d < 12; d++) {
        if (top[x + d] >= 0) return x + d;
        if (top[x - d] >= 0) return x - d;
      }
      return x;
    };
    let peakX = minX, peakY = Infinity;
    for (let x = minX; x <= maxX; x++) {
      if (top[x] >= 0 && top[x] < peakY) { peakY = top[x]; peakX = x; }
    }
    const nx = (x) => (x - minX) / span;
    const ny = (y) => (y - sil.minY) / Math.max(1, sil.maxY - sil.minY);
    const topAt = (x) => { const c = near(x); return top[c] >= 0 ? top[c] : sil.minY; };
    const botAt = (x) => { const c = near(x); return bot[c] >= 0 ? bot[c] : sil.maxY; };
    const midAt = (x) => (topAt(x) + botAt(x)) / 2;

    const xFront = minX, xFront2 = colOf(0.16), xTail2 = colOf(0.80), xTail = maxX;
    const peakN = clamp(nx(peakX), 0.28, 0.9);
    return [
      [0, ny(midAt(xFront))],                 // 0: 앞머리 (끝)
      [nx(xFront2), ny(topAt(xFront2))],      // 1: 앞머리 위
      [peakN, ny(topAt(peakX))],              // 2: 산 위
      [nx(xTail2), ny(topAt(xTail2))],        // 3: 꼬리 위
      [1, ny(midAt(xTail))],                  // 4: 꼬리 (끝)
      [nx(xTail2), ny(botAt(xTail2))],        // 5: 꼬리 아래
      [peakN, ny(botAt(peakX))],              // 6: 산 아래
      [nx(xFront2), ny(botAt(xFront2))],      // 7: 앞머리 아래
    ];
  }

  /* B안: 원장님이 사진에 찍어 준 10점 배치를 그대로 쓰되, 좌표를 사진 한 장에
   * 고정하지 않고 선택된 눈썹 아트워크의 실제 잉크 실루엣(sil)에 맞춰 계산한다.
   *  0 앞머리 위쪽 시작 · 1 상단 중간 · 2 산 위 · 3 꼬리 위 · 4 꼬리 끝
   *  5 산 아래 · 6 아래 중간 · 7 앞머리 아래 · 8 앞머리 가운데 · 9 앞머리 위
   * 앞머리 8·9·7 세 점이 둥글게 감싸도록 하고, 얇은 털 끝 한두 가닥 때문에
   * 경계가 튀지 않게 이웃 열의 분위수로 위/아래 경계를 부드럽게 만든 뒤,
   * 점이 잉크에서 1px 넘게 떠 있으면 가장 가까운 잉크 위로 붙여 준다.
   */
  function defaultPoints10(sil) {
    const { top, bot, minX, maxX } = sil;
    const span = Math.max(1, maxX - minX);
    const vspan = Math.max(1, sil.maxY - sil.minY);
    const rad = clamp(Math.round(span * 0.015), 2, 24);
    const colOf = (t) => clamp(Math.round(minX + t * span), minX, maxX);
    const pick = (v, pct) => { v.sort((a, b) => a - b); return v[Math.round((pct / 100) * (v.length - 1))]; };
    // 위 경계는 살짝 안쪽(낮은 분위수), 아래 경계는 살짝 바깥쪽(높은 분위수)
    // → 털 끝 한 가닥에 점이 매달리지 않으면서 잉크를 꽉 감싼다
    const envelope = (arr, pct) => {
      const out = new Float64Array(arr.length).fill(NaN);
      for (let x = minX; x <= maxX; x++) {
        const v = [];
        for (let c = Math.max(minX, x - rad); c <= Math.min(maxX, x + rad); c++) if (arr[c] >= 0) v.push(arr[c]);
        if (v.length) out[x] = pick(v, pct);
      }
      let last = NaN;
      for (let x = minX; x <= maxX; x++) { if (Number.isNaN(out[x])) out[x] = last; else last = out[x]; }
      let next = NaN;
      for (let x = maxX; x >= minX; x--) { if (Number.isNaN(out[x])) out[x] = next; else next = out[x]; }
      return out;
    };
    const topE = envelope(top, 40), botE = envelope(bot, 60);
    const topAt = (x) => (Number.isNaN(topE[x]) ? sil.minY : topE[x]);
    const botAt = (x) => (Number.isNaN(botE[x]) ? sil.maxY : botE[x]);
    const midAt = (x) => (topAt(x) + botAt(x)) / 2;

    // 산(가장 높은 곳)은 한 열이 아니라 부드럽게 만든 위 경계의 최소값으로 잡는다
    let peakX = minX, peakY = Infinity;
    for (let x = minX; x <= maxX; x++) {
      const v = topE[x];
      if (!Number.isNaN(v) && v < peakY) { peakY = v; peakX = x; }
    }

    const nx = (x) => (x - minX) / span;
    const ny = (y) => (y - sil.minY) / vspan;
    const toC = (p) => [minX + p[0] * span, sil.minY + p[1] * vspan];
    const toN = (cx, cy) => [(cx - minX) / span, (cy - sil.minY) / vspan];
    // 점이 잉크에서 1px 넘게 떠 있으면 가장 가까운 잉크(그 열의 위·아래 사이)로 붙인다
    const snapInk = (p) => {
      const [cx, cy] = toC(p);
      let best = null;
      for (let c = Math.floor(cx - 6); c <= Math.ceil(cx + 6); c++) {
        if (c < minX || c > maxX || top[c] < 0) continue;
        const y = clamp(cy, top[c], bot[c]);
        const d = Math.hypot(c - cx, y - cy);
        if (!best || d < best[0]) best = [d, c, y];
      }
      if (!best || best[0] <= 1) return p;
      return toN(best[1], best[2]);
    };

    // 앞머리(왼쪽) 바깥 경계: 그 행에서 잉크가 시작하는 가장 왼쪽 열.
    // 9번 점을 이 경계 위에 두면 7·8·9·0이 안으로 꺾이지 않는 볼록한 호를 이룬다.
    const xFrontLim = colOf(0.30);
    const leftAt = (y) => {
      const ya = Math.floor(y), yb = Math.ceil(y);
      for (let x = minX; x <= xFrontLim; x++) {
        if (top[x] >= 0 && top[x] <= yb && bot[x] >= ya) return x;
      }
      return minX;
    };

    // x 위치 비율은 원장님이 "점 위치는 맞다"고 한 IMG_7473(B_POINTS) 배치 그대로 되돌린다.
    // (잉크에 딱 붙는 계산 방식만 유지하고, 각 점이 눈썹 위 어디에 놓이는지는 7473과 같게)
    // 산은 실제로 잡힌 peakX가 0.62보다 왼쪽이면 7473의 산 자리(0.67)를 쓴다.
    const nPeak = nx(peakX);
    const tPeak = nPeak < 0.62 ? 0.67 : clamp(nPeak, 0.62, 0.72);
    const xPeak = colOf(tPeak);
    const t0 = colOf(0.08), t1 = colOf(0.37), t3 = colOf(0.86);
    const t6 = colOf(0.27), t7 = colOf(0.03);
    const yFrontMid = midAt(minX);
    const yTop0 = topAt(t0);
    // 8번(가장 바깥 중간 높이)과 0번(앞쪽 상단) 사이 62% 높이에서 바깥 경계를 따라 9번을 잡는다
    const y9 = yFrontMid + 0.62 * (yTop0 - yFrontMid);
    const pts = [
      [nx(t0), ny(yTop0)],                              // 0: 앞쪽 상단 시작 (앞머리 3점과 간격)
      [nx(t1), ny(topAt(t1))],                          // 1: 상단 중간
      [nx(xPeak), ny(topAt(xPeak))],                    // 2: 산 위
      [nx(t3), ny(topAt(t3))],                          // 3: 꼬리 위
      [1, ny(midAt(maxX))],                             // 4: 꼬리 끝
      [nx(xPeak), ny(botAt(xPeak))],                    // 5: 산 아래
      [nx(t6), ny(botAt(t6))],                          // 6: 아래 중간
      [nx(t7), ny(botAt(t7))],                          // 7: 앞머리 아래
      [0, ny(yFrontMid)],                               // 8: 앞머리 가운데 (가장 바깥)
      [nx(leftAt(y9)), ny(y9)],                         // 9: 앞머리 위 (바깥 경계, 8과 0 사이 볼록 호)
    ];
    const out = pts.map(snapInk);
    // 9번이 8–0 직선보다 안쪽(아래)으로 들어가면 바깥으로 밀어 볼록성을 보장한다
    const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (cross(out[8], out[9], out[0]) < 1e-4) {
      const a = out[8], p = out[9], c = out[0];
      const dx = c[0] - a[0], dy = c[1] - a[1], len = Math.hypot(dx, dy) || 1;
      const k = (1e-4 - cross(a, p, c)) / len;
      out[9] = [p[0] + (dy / len) * k, p[1] - (dx / len) * k];
    }
    return out;
  }

  function schemePoints(sil) {
    return SCHEME === 'B' ? defaultPoints10(sil) : defaultPoints8(sil);
  }

  /* --------------------------------------------------------- artwork cache */
  const ART = new WeakMap(); // el -> {key, W,H,r,SW,SH,cv,ink}

  function artKey(el, W, H) {
    const img = el.querySelector('img');
    if (img) return 'img|' + W + 'x' + H + '|' + (el.dataset.imgscale || 1) + '|' + (img.currentSrc || img.src || '').length + '|' + (img.naturalWidth || 0);
    const svg = el.querySelector('svg');
    return 'svg|' + W + 'x' + H + '|' + (svg ? svg.innerHTML.length : 0);
  }

  async function loadSourceImage(el) {
    const img = el.querySelector('img');
    if (img) {
      if (!img.complete || !img.naturalWidth) {
        try { await img.decode(); } catch (_) { }
      }
      return img.naturalWidth ? img : null;
    }
    const svg = el.querySelector('svg');
    if (!svg) return null;
    try {
      const clone = svg.cloneNode(true);
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      const vb = (clone.getAttribute('viewBox') || '0 0 700 330').split(/[\s,]+/).map(Number);
      clone.setAttribute('width', vb[2] || 700);
      clone.setAttribute('height', vb[3] || 330);
      const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
      const im = new Image();
      im.src = src;
      await im.decode();
      return im;
    } catch (_) { return null; }
  }

  async function prepare(el) {
    const W = el.offsetWidth, H = el.offsetHeight;
    if (!W || !H) return null;
    const key = artKey(el, W, H);
    const cached = ART.get(el);
    if (cached && cached.key === key) return cached;

    const source = await loadSourceImage(el);
    if (!source) return null;

    const r = clamp(1200 / W, 2, 6);
    const SW = Math.max(80, Math.round(W * r));
    const SH = Math.max(40, Math.round(H * r));
    const cv = doc.createElement('canvas');
    cv.width = SW * 2; cv.height = SH * 2;           // 사방 50% 여유 (변형이 밖으로 나가도 잘리지 않게)
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.translate(SW / 2, SH / 2);                    // 캔버스 한가운데 = 눈썹 박스 한가운데
    ctx.scale(r, r);
    const s = clamp(num(el.dataset.imgscale, 1) || 1, 0.05, 4);
    ctx.translate(W / 2, H / 2); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2);
    try { ctx.drawImage(source, 0, 0, W, H); } catch (_) { return null; }

    const sil = silhouette(ctx, cv.width, cv.height);
    if (!sil) return null;
    const ink = {
      x0: sil.minX / r - W / 2, y0: sil.minY / r - H / 2,
      w: (sil.maxX - sil.minX + 1) / r, h: (sil.maxY - sil.minY + 1) / r,
    };
    const art = { key, W, H, r, SW, SH, cv, ink, src: schemePoints(sil) };
    ART.set(el, art);
    if (!parsePts(el.dataset.areaSrc)) {
      el.dataset.areaSrc = JSON.stringify(art.src.map((p) => [+p[0].toFixed(4), +p[1].toFixed(4)]));
      el.dataset.areaPts = el.dataset.areaSrc;
      delete el.dataset.areaOn;
    }
    return art;
  }

  /* ---------------------------------------------------------------- warp */
  /* v20.14 ── 잡은 선만 움직이는 국소 변형.
   * 예전 TPS는 눈썹 전체를 하나의 곡면으로 휘게 해서, 아랫선 점을 끌어도
   * 윗선이 조금 따라 움직였다. 이제는 조절점마다 '자기 주변에서만 부드럽게
   * 0으로 줄어드는' 변위를 더한다. 지지 반경 밖의 변위는 정확히 0이라
   * 맞은편 선(윗선↔아랫선)은 전혀 움직이지 않는다.
   * 가로 방향은 더 넓게 잡아, 한 점을 끌어도 그 선을 따라 자연스럽게 휜다. */
  const WARP_SUPPORT = 0.46;   // 눈썹 높이 기준 반경
  const WARP_HSCALE = 0.55;    // 가로 거리 축소(선을 따라 부드럽게)
  function buildField(art, srcPts, curPts) {
    const A = art.ink.w / Math.max(1e-6, art.ink.h);
    const n = Math.min(srcPts.length, curPts.length);
    const sx = new Float64Array(n), sy = new Float64Array(n);
    const dx = new Float64Array(n), dy = new Float64Array(n);
    let moved = false;
    for (let i = 0; i < n; i++) {
      sx[i] = (srcPts[i][0] - 0.5) * A; sy[i] = srcPts[i][1] - 0.5;
      dx[i] = (curPts[i][0] - srcPts[i][0]) * A; dy[i] = curPts[i][1] - srcPts[i][1];
      if (Math.abs(dx[i]) > 1e-6 || Math.abs(dy[i]) > 1e-6) moved = true;
    }
    if (!moved) return null;
    const R2 = WARP_SUPPORT * WARP_SUPPORT;
    const offset = (X, Y) => {
      let ux = 0, uy = 0;
      for (let i = 0; i < n; i++) {
        const ax = (X - sx[i]) * WARP_HSCALE, ay = Y - sy[i];
        const d2 = ax * ax + ay * ay;
        if (d2 >= R2) continue;
        const t = 1 - d2 / R2, k = t * t;
        ux += dx[i] * k; uy += dy[i] * k;
      }
      return [ux, uy];
    };
    return {
      forward: (X, Y) => { const [ux, uy] = offset(X, Y); return [X + ux, Y + uy]; },
      // 변위가 작으므로 되짚어 넣는 반복으로 충분히 정확하다.
      inverse: (X, Y) => {
        let px = X, py = Y;
        for (let it = 0; it < 4; it++) {
          const [ux, uy] = offset(px, py);
          px = X - ux; py = Y - uy;
        }
        return [px, py];
      },
    };
  }

  const isIdentity = (a, b) => a.every((p, i) => Math.abs(p[0] - b[i][0]) < 1e-4 && Math.abs(p[1] - b[i][1]) < 1e-4);

  /* --------------------------------------------------- inverse warp (v20.5)
   * v20.4까지는 삼각 메쉬를 0.7px씩 겹쳐 그렸다. 그 방식은 반투명한 섀도우
   * 눈썹처럼 알파가 낮은 아트워크에서 이음매마다 색이 두 번 칠해져 세로·
   * 대각선 줄이 생겼다. v20.5는 출력 픽셀마다 '이 점은 원본 어디에서 왔나'를
   * 역 TPS로 계산해 원본 픽셀을 쌍선형 보간으로 한 번만 찍는다. 겹침도 틈도
   * 생길 수 없고, 알파를 미리 곱해 샘플링하므로 가장자리도 매끈하다.
   * 역변환 값은 4px 격자에서만 계산하고 그 사이는 격자 값을 보간해 쓴다
   * (드래그 중에도 프레임이 밀리지 않게).
   */
  const PAD = 0.09;
  const WARP_STEP = 4;                 // 역변환 격자 간격 (캔버스 px)
  const SRC_PIX = new WeakMap();       // art.cv -> ImageData (한 번만 읽는다)

  function sourcePixels(art) {
    let d = SRC_PIX.get(art.cv);
    if (!d) {
      d = art.cv.getContext('2d').getImageData(0, 0, art.cv.width, art.cv.height);
      SRC_PIX.set(art.cv, d);
    }
    return d;
  }

  function renderWarp(el) {
    const art = ART.get(el);
    const canvas = el.querySelector('.area-canvas');
    if (!art || !canvas) return;
    const srcPts = parsePts(el.dataset.areaSrc) || art.src;
    const curPts = parsePts(el.dataset.areaPts) || srcPts;
    if (canvas.width !== art.cv.width) canvas.width = art.cv.width;
    if (canvas.height !== art.cv.height) canvas.height = art.cv.height;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (isIdentity(srcPts, curPts)) { ctx.drawImage(art.cv, 0, 0); return; } // 변형 없음: 원본 그대로

    const { ink, r, W, H } = art;
    const A = ink.w / Math.max(1e-6, ink.h);
    const toL = (p) => [(p[0] - 0.5) * A, p[1] - 0.5];
    const field = buildField(art, srcPts, curPts);
    if (!field) return;
    const warp = (nx, ny) => {                            // 정방향: 원본 → 변형
      const [u, v] = field.forward((nx - 0.5) * A, ny - 0.5);
      return [u / A + 0.5, v + 0.5];
    };
    const back = (lx, ly) => field.inverse(lx, ly);        // 역방향: 변형 → 원본
    void toL;
    const X = (nx) => (ink.x0 + nx * ink.w + W / 2) * r;   // 눈썹 좌표 → 캔버스 px
    const Y = (ny) => (ink.y0 + ny * ink.h + H / 2) * r;
    const toNx = (px) => (px / r - W / 2 - ink.x0) / ink.w;
    const toNy = (py) => (py / r - H / 2 - ink.y0) / ink.h;

    /* 1) 변형된 눈썹이 놓이는 출력 영역을 경계를 따라 앞변환해 구한다. */
    let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
    const N = 24;
    for (let k = 0; k <= N; k++) {
      const t = -PAD + (1 + PAD * 2) * (k / N);
      for (let s = 0; s < 4; s++) {
        const nx = s < 2 ? t : (s === 2 ? -PAD : 1 + PAD);
        const ny = s === 0 ? -PAD : (s === 1 ? 1 + PAD : t);
        const [wx, wy] = warp(nx, ny);
        const px = X(wx), py = Y(wy);
        if (px < bx0) bx0 = px; if (px > bx1) bx1 = px;
        if (py < by0) by0 = py; if (py > by1) by1 = py;
      }
    }
    const x0 = Math.max(0, Math.floor(bx0) - 2), x1 = Math.min(canvas.width, Math.ceil(bx1) + 2);
    const y0 = Math.max(0, Math.floor(by0) - 2), y1 = Math.min(canvas.height, Math.ceil(by1) + 2);
    if (!(x1 > x0 && y1 > y0)) return;

    /* 2) 역변환 값을 4px 격자에서 미리 계산한다. */
    const gw = Math.ceil((x1 - x0) / WARP_STEP) + 2, gh = Math.ceil((y1 - y0) / WARP_STEP) + 2;
    const gx = new Float32Array(gw * gh), gy = new Float32Array(gw * gh);
    for (let j = 0; j < gh; j++) {
      const py = y0 + j * WARP_STEP;
      for (let i = 0; i < gw; i++) {
        const px = x0 + i * WARP_STEP;
        const [u, v] = back((toNx(px) - 0.5) * A, toNy(py) - 0.5);
        const k = j * gw + i;
        gx[k] = X(u / A + 0.5); gy[k] = Y(v + 0.5);
      }
    }

    /* 3) 출력 픽셀마다 원본 좌표를 보간하고, 그 자리의 원본을 쌍선형 샘플링. */
    const src = sourcePixels(art).data, sw = art.cv.width, sh = art.cv.height;
    const out = ctx.createImageData(x1 - x0, y1 - y0), od = out.data, ow = x1 - x0;
    for (let py = y0; py < y1; py++) {
      const fy = (py - y0) / WARP_STEP, jy = Math.floor(fy), ty = fy - jy;
      const rowN = jy * gw, rowS = rowN + gw;
      for (let px = x0; px < x1; px++) {
        const fx = (px - x0) / WARP_STEP, ix = Math.floor(fx), tx = fx - ix;
        const i00 = rowN + ix, i10 = i00 + 1, i01 = rowS + ix, i11 = i01 + 1;
        const sx = (gx[i00] * (1 - tx) + gx[i10] * tx) * (1 - ty) + (gx[i01] * (1 - tx) + gx[i11] * tx) * ty;
        const sy = (gy[i00] * (1 - tx) + gy[i10] * tx) * (1 - ty) + (gy[i01] * (1 - tx) + gy[i11] * tx) * ty;
        if (!(sx > -1 && sy > -1 && sx < sw && sy < sh)) continue;
        const fx0 = Math.floor(sx), fy0 = Math.floor(sy), ax = sx - fx0, ay = sy - fy0;
        const wx0 = 1 - ax, wy0 = 1 - ay;
        const w00 = wx0 * wy0, w10 = ax * wy0, w01 = wx0 * ay, w11 = ax * ay;
        let rr = 0, gg = 0, bb = 0, aa = 0;
        if (fy0 >= 0 && fy0 < sh) {
          if (fx0 >= 0 && fx0 < sw) { const s = (fy0 * sw + fx0) * 4, a = src[s + 3]; rr += src[s] * a * w00; gg += src[s + 1] * a * w00; bb += src[s + 2] * a * w00; aa += a * w00; }
          if (fx0 + 1 >= 0 && fx0 + 1 < sw && w10) { const s = (fy0 * sw + fx0 + 1) * 4, a = src[s + 3]; rr += src[s] * a * w10; gg += src[s + 1] * a * w10; bb += src[s + 2] * a * w10; aa += a * w10; }
        }
        if (fy0 + 1 >= 0 && fy0 + 1 < sh) {
          if (fx0 >= 0 && fx0 < sw && w01) { const s = ((fy0 + 1) * sw + fx0) * 4, a = src[s + 3]; rr += src[s] * a * w01; gg += src[s + 1] * a * w01; bb += src[s + 2] * a * w01; aa += a * w01; }
          if (fx0 + 1 >= 0 && fx0 + 1 < sw && w11) { const s = ((fy0 + 1) * sw + fx0 + 1) * 4, a = src[s + 3]; rr += src[s] * a * w11; gg += src[s + 1] * a * w11; bb += src[s + 2] * a * w11; aa += a * w11; }
        }
        if (aa <= 0) continue;
        const o = ((py - y0) * ow + (px - x0)) * 4;
        od[o] = rr / aa; od[o + 1] = gg / aa; od[o + 2] = bb / aa; od[o + 3] = aa;
      }
    }
    ctx.putImageData(out, x0, y0);
  }

  /* --------------------------------------------------------- editing state */
  let editEl = null;
  let dragIndex = -1;
  /* v20.14 ── 영역 조정 중의 되돌리기/다시 실행.
   * 예전에는 플로팅 [되돌리기]가 레이어를 통째로 다시 만들어 조정 창이 닫혔다.
   * 이제 조절점 위치만 이 스택에서 되돌리고, 창은 그대로 둔다. */
  const areaPast = [];
  const areaFuture = [];
  function areaSnapshot(el) {
    if (!el) return null;
    return JSON.stringify({ pts: el.dataset.areaPts || '', rot: el.dataset.rot || '0' });
  }
  function pushAreaHistory(el) {
    if (!el) return;
    const snap = areaSnapshot(el);
    if (areaPast.length && areaPast[areaPast.length - 1] === snap) return;
    areaPast.push(snap);
    if (areaPast.length > 60) areaPast.shift();
    areaFuture.length = 0;
  }
  function applyAreaSnapshot(el, snap) {
    if (!el || !snap) return false;
    const st = JSON.parse(snap);
    if (st.pts) el.dataset.areaPts = st.pts;
    else delete el.dataset.areaPts;
    if (st.rot !== undefined && el.dataset.rot !== st.rot) {
      el.dataset.rot = st.rot;
      el.style.transform = 'rotate(' + st.rot + 'deg)';
    }
    syncWarped(el); paintOutline(el); renderWarp(el);
    return true;
  }
  function undoArea() {
    const el = editEl;
    if (!el || !areaPast.length) return false;
    const current = areaSnapshot(el);
    const snap = areaPast.pop();
    if (current !== null && current === snap && areaPast.length) return undoArea();
    areaFuture.push(current);
    if (areaFuture.length > 60) areaFuture.shift();
    return applyAreaSnapshot(el, snap);
  }
  function redoArea() {
    const el = editEl;
    if (!el || !areaFuture.length) return false;
    areaPast.push(areaSnapshot(el));
    return applyAreaSnapshot(el, areaFuture.pop());
  }
  let rafId = 0;
  let lastZoom = 1;
  const world = () => doc.getElementById('world');

  function zoomNow() {
    const w = world();
    if (!w) return 1;
    const t = getComputedStyle(w).transform;
    if (!t || t === 'none') return 1;
    const m = t.match(/matrix\(([^)]+)\)/);
    if (!m) return 1;
    const a = parseFloat(m[1].split(',')[0]);
    return Number.isFinite(a) && a > 0 ? a : 1;
  }

  function boxFrac(el, p) {
    const art = ART.get(el);
    if (!art) return [0.5, 0.5];
    const { ink, W, H } = art;
    return [(ink.x0 + p[0] * ink.w) / W, (ink.y0 + p[1] * ink.h) / H];
  }

  /* v20.14 ── 눈썹 그림은 반전(scaleX -1)해서 보이는데 점선·조절점은
   * 반전 없이 그려져, 왼쪽 눈썹에서 외곽선이 오른쪽 모양으로 떠 있었다.
   * 화면에 그릴 때만 x를 뒤집어 눈썹 그림과 정확히 겹치게 한다.
   * (dataset.areaPts 자체는 눈썹 그림 좌표 그대로 둔다.) */
  function viewFrac(el, p) {
    const f = boxFrac(el, p);
    return [el.dataset.flip === '1' ? 1 - f[0] : f[0], f[1]];
  }

  function clientToNorm(el, clientX, clientY) {
    const art = ART.get(el);
    if (!art) return null;
    const rc = el.getBoundingClientRect();
    const cx = rc.left + rc.width / 2, cy = rc.top + rc.height / 2;
    const z = zoomNow();
    let x = (clientX - cx) / z, y = (clientY - cy) / z;
    const ang = -(num(el.dataset.rot, 0)) * Math.PI / 180;
    const rx = x * Math.cos(ang) - y * Math.sin(ang);
    const ry = x * Math.sin(ang) + y * Math.cos(ang);
    let lx = rx + el.offsetWidth / 2, ly = ry + el.offsetHeight / 2;
    if (el.dataset.flip === '1') lx = el.offsetWidth - lx;
    const { ink } = art;
    return [(lx - ink.x0) / ink.w, (ly - ink.y0) / ink.h];
  }

  const HANDLE_META = SCHEME === 'B'
    ? [
      ['앞머리 끝', 'top'], ['상단', 'top'], ['산 위', 'top'], ['꼬리 위', 'top'], ['꼬리', 'mid'],
      ['산 아래', 'bot'], ['아래', 'bot'], ['앞머리 아래', 'bot'], ['앞머리 가운데', 'mid'], ['앞머리 위', 'mid'],
    ]
    : [
      ['앞머리', 'mid'], ['앞머리 위', 'top'], ['산 위', 'top'], ['꼬리 위', 'top'],
      ['꼬리', 'mid'], ['꼬리 아래', 'bot'], ['산 아래', 'bot'], ['앞머리 아래', 'bot'],
    ];

  function outlinePoints(el) {
    const pts = parsePts(el.dataset.areaPts);
    if (!pts) return '';
    return pts.map((p) => {
      const [fx, fy] = viewFrac(el, p);
      return (fx * 100).toFixed(3) + ',' + (fy * 100).toFixed(3);
    }).join(' ');
  }

  function paintOutline(el) {
    const poly = el.querySelector('.area-outline polygon');
    if (poly) poly.setAttribute('points', outlinePoints(el));
    const pts = parsePts(el.dataset.areaPts);
    if (!pts) return;
    el.querySelectorAll('.area-handle').forEach((h) => {
      const i = +h.dataset.i;
      const [fx, fy] = viewFrac(el, pts[i]);
      h.style.left = (fx * 100) + '%';
      h.style.top = (fy * 100) + '%';
    });
  }

  function buildOutline(el) {
    el.querySelectorAll('.area-outline,.area-handle').forEach((n) => n.remove());
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'area-outline');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    const poly = doc.createElementNS('http://www.w3.org/2000/svg', 'polygon');
    poly.setAttribute('points', outlinePoints(el));
    svg.appendChild(poly);
    el.appendChild(svg);
    HANDLE_META.forEach((meta, i) => {
      const b = doc.createElement('button');
      b.type = 'button';
      b.className = 'area-handle area-' + meta[1];
      b.dataset.i = String(i);
      b.setAttribute('aria-label', meta[0] + ' 조절');
      b.title = meta[0];
      b.addEventListener('pointerdown', onHandleDown);
      el.appendChild(b);
    });
    paintOutline(el);
  }

  function onHandleDown(e) {
    const h = e.target.closest && e.target.closest('.area-handle');
    if (!editEl || !h) return;
    e.preventDefault();
    e.stopPropagation();
    startDrag(+h.dataset.i, e);
  }

  /* 눈썹이 화면에서 작으므로, 조정을 시작할 때 눈썹이 잘 보이게 확대해 준다 */
  function focusBrow(el) {
    const api = window.suriViewV201;
    const stage = doc.getElementById('stage');
    const world = doc.getElementById('world');
    if (!api || !stage || !world) return;
    const W = el.offsetWidth, H = el.offsetHeight;
    if (!W || !H) return;
    const target = Math.min(stage.clientWidth * 0.66, 320);
    const z = clamp(target / W, 1, 7);
    if (z <= 1.02) return;
    const bx = (parseFloat(el.style.left) || 0) + W / 2;
    const by = (parseFloat(el.style.top) || 0) + H / 2;
    const wcx = world.clientWidth / 2, wcy = world.clientHeight / 2;
    const ty = stage.clientHeight * 0.40;
    api.set(z, -(bx - wcx) * z, ty - wcy - (by - wcy) * z);
  }

  let dragBase = null;

  function startDrag(i, ev) {
    if (!editEl) return;
    const pts = parsePts(editEl.dataset.areaPts);
    if (!pts) return;
    pushAreaHistory(editEl);
    const p = clientToNorm(editEl, ev.clientX, ev.clientY);
    if (!p) return;
    dragIndex = i;
    dragBase = { p, pt: [pts[i][0], pts[i][1]] };
    doc.addEventListener('pointermove', moveDrag, { passive: false });
    doc.addEventListener('pointerup', endDrag, true);
    doc.addEventListener('pointercancel', endDrag, true);
  }

  function moveDrag(e) {
    if (dragIndex < 0 || !editEl || !dragBase) return;
    e.preventDefault();
    e.stopPropagation();
    const p = clientToNorm(editEl, e.clientX, e.clientY);
    if (!p) return;
    const pts = parsePts(editEl.dataset.areaPts);
    if (!pts) return;
    const nx = dragBase.pt[0] + (p[0] - dragBase.p[0]);
    const ny = dragBase.pt[1] + (p[1] - dragBase.p[1]);
    pts[dragIndex] = [clamp(nx, -0.35, 1.35), clamp(ny, -0.6, 1.6)];
    editEl.dataset.areaPts = JSON.stringify(pts.map((q) => [+q[0].toFixed(4), +q[1].toFixed(4)]));
    paintOutline(editEl);
    renderWarp(editEl);
  }

  function endDrag() {
    doc.removeEventListener('pointermove', moveDrag);
    doc.removeEventListener('pointerup', endDrag, true);
    doc.removeEventListener('pointercancel', endDrag, true);
    if (dragIndex >= 0) {
      dragIndex = -1;
      dragBase = null;
      if (editEl) { syncWarped(editEl); renderWarp(editEl); }
    }
  }

  /* 조절점이 서로 겹쳐도 화면에서 가장 가까운 점을 집는다 */
  function pickHandle(clientX, clientY) {
    if (!editEl) return -1;
    let best = -1, bd = Infinity;
    editEl.querySelectorAll('.area-handle').forEach((h) => {
      const r = h.getBoundingClientRect();
      const d = Math.hypot(clientX - (r.left + r.width / 2), clientY - (r.top + r.height / 2));
      if (d < bd) { bd = d; best = +h.dataset.i; }
    });
    return bd <= 26 ? best : -1;
  }

  function ensureCanvas(el) {
    let c = el.querySelector('.area-canvas');
    if (!c) {
      c = doc.createElement('canvas');
      c.className = 'area-canvas';
      c.setAttribute('aria-hidden', 'true');
      el.insertBefore(c, el.firstChild);
    }
    const img = el.querySelector('img');
    if (img) img.style.visibility = 'hidden';
    c.style.opacity = String(clamp(num(el.dataset.intensity, 100) / 100, 0.05, 1));
    c.style.transform = el.dataset.flip === '1' ? 'scaleX(-1)' : '';
    c.style.transformOrigin = 'center';
    return c;
  }

  /* 모든 조정된 눈썹의 캔버스 밝기·반전을 dataset에 맞춘다 */
  function syncCanvasLook() {
    doc.querySelectorAll('.brow').forEach((el) => {
      const c = el.querySelector('.area-canvas');
      if (!c) return;
      c.style.opacity = String(clamp(num(el.dataset.intensity, 100) / 100, 0.05, 1));
      c.style.transform = el.dataset.flip === '1' ? 'scaleX(-1)' : '';
    });
  }

  /* dataset 상태에 맞춰 캔버스 표시를 켜고 끈다 */
  function syncWarped(el) {
    const srcPts = parsePts(el.dataset.areaSrc);
    const curPts = parsePts(el.dataset.areaPts);
    if (!srcPts || !curPts || isIdentity(srcPts, curPts)) {
      const c = el.querySelector('.area-canvas');
      if (c) c.remove();
      const img = el.querySelector('img');
      if (img) img.style.visibility = '';
      delete el.dataset.areaOn;
      return false;
    }
    ensureCanvas(el);
    el.dataset.areaOn = '1';
    return true;
  }

  /* --------------------------------------------------------------- panel */
  function panel() { return doc.getElementById('areaAdjustPanelV201'); }

  /* 눈썹 선택창(하단 시트 #sheet)을 닫는다. 시트는 level2/level3 = 열림, level1 = 닫힘. */
  function closeSheet() {
    const s = doc.getElementById('sheet');
    if (!s) return;
    s.classList.remove('open');
    s.classList.remove('level2');
    s.classList.remove('level3');
    s.classList.add('level1');
    s.style.height = '0px';
    const rail = doc.getElementById('rail'), designRail = doc.getElementById('designRail');
    if (rail) rail.style.display = 'none';
    if (designRail) designRail.style.display = 'none';
  }

  function buildPanel() {
    if (panel()) return panel();
    const box = doc.createElement('div');
    box.id = 'areaAdjustPanelV201';
    box.className = 'area-panel';
    box.innerHTML =
      '<div class="ap-head"><b>눈썹 영역 조정</b><button type="button" class="ap-close" aria-label="닫기">✕</button></div>' +
      '<div class="ap-hint">점선 위의 점을 끌면 앞머리·산·꼬리·두께가 바뀌고, 눈썹 결도 함께 따라옵니다. 두 손가락으로 확대하면 더 쉽게 맞출 수 있어요.</div>' +
      '<div class="ap-row">' +
      '<button type="button" data-ap="rot-">각도 −</button>' +
      '<button type="button" data-ap="rot+">각도 +</button>' +
      '<button type="button" data-ap="thick-">두께 −</button>' +
      '<button type="button" data-ap="thick+">두께 +</button>' +
      '</div>' +
      '<div class="ap-row ap-row-4">' +
      '<button type="button" class="ap-reset" data-ap="reset">원본복원</button>' +
      '<button type="button" class="ap-compare" data-ap="compare">원본비교</button>' +
      '<button type="button" class="ap-guide" data-ap="guide">가이드제거</button>' +
      '<button type="button" class="ap-done" data-ap="done">완료</button>' +
      '</div>';
    doc.body.appendChild(box);
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ap]');
      if (!b) { if (e.target.closest('.ap-close')) close(); return; }
      const act = b.dataset.ap;
      if (act === 'done' || act === 'close') { close(); return; }
      if (!editEl) return;
      if (act === 'reset') { resetShape(editEl); return; }
      if (act === 'thick+') nudgeThickness(editEl, +0.032);
      if (act === 'thick-') nudgeThickness(editEl, -0.032);
      if (act === 'rot-') rotateBy(editEl, -2);
      if (act === 'rot+') rotateBy(editEl, 2);
    });
    const cmpBtn = box.querySelector('.ap-compare');
    let comparing = false;
    const startCompare = (e) => {
      if (!editEl) return;
      e.preventDefault();
      e.stopPropagation();
      comparing = true;
      cmpBtn.classList.add('on');
      const c = editEl.querySelector('.area-canvas');
      if (c) c.style.visibility = 'hidden';
      const img = editEl.querySelector('img');
      if (img) img.style.visibility = '';
      editEl.querySelectorAll('.area-outline,.area-handle').forEach((n) => { n.style.opacity = '0'; });
    };
    const endCompare = () => {
      if (!comparing) return;
      comparing = false;
      cmpBtn.classList.remove('on');
      if (!editEl) return;
      const c = editEl.querySelector('.area-canvas');
      if (c) c.style.visibility = '';
      syncWarped(editEl);
      editEl.querySelectorAll('.area-outline,.area-handle').forEach((n) => { n.style.opacity = ''; });
    };
    if (cmpBtn) {
      cmpBtn.addEventListener('pointerdown', startCompare);
      cmpBtn.addEventListener('pointerup', endCompare);
      cmpBtn.addEventListener('pointercancel', endCompare);
      cmpBtn.addEventListener('pointerleave', endCompare);
      doc.addEventListener('pointerup', endCompare, true);
      doc.addEventListener('pointercancel', endCompare, true);
    }

    /* 가이드제거: 누르고 있는 동안만 점선 외곽과 조절점을 숨긴다(눈썹 결은 그대로 보임).
     * 손을 떼면 다시 나타난다. 원본비교와 같은 조작 방식. */
    const guideBtn = box.querySelector('.ap-guide');
    let guideHidden = false;
    const startGuideHide = (e) => {
      if (!editEl) return;
      if (e) { e.preventDefault(); e.stopPropagation(); }
      guideHidden = true;
      if (guideBtn) guideBtn.classList.add('on');
      editEl.querySelectorAll('.area-outline,.area-handle').forEach((n) => { n.style.opacity = '0'; });
    };
    const endGuideHide = () => {
      if (!guideHidden) return;
      guideHidden = false;
      if (guideBtn) guideBtn.classList.remove('on');
      if (!editEl) return;
      editEl.querySelectorAll('.area-outline,.area-handle').forEach((n) => { n.style.opacity = ''; });
    };
    if (guideBtn) {
      guideBtn.addEventListener('pointerdown', startGuideHide);
      guideBtn.addEventListener('pointerup', endGuideHide);
      guideBtn.addEventListener('pointercancel', endGuideHide);
      guideBtn.addEventListener('pointerleave', endGuideHide);
      guideBtn.addEventListener('keydown', (e) => {
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); startGuideHide(null); }
      });
      guideBtn.addEventListener('keyup', (e) => {
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); endGuideHide(); }
      });
      guideBtn.addEventListener('blur', endGuideHide);
      doc.addEventListener('pointerup', endGuideHide, true);
      doc.addEventListener('pointercancel', endGuideHide, true);
    }
    box._endGuideHide = endGuideHide;
    box.addEventListener('pointerdown', (e) => e.stopPropagation());
    return box;
  }

  function showPanel() {
    const p = buildPanel();
    if (p._endGuideHide) p._endGuideHide();
    p.classList.add('show');
    placeStageControls();
    // 시트가 닫히는 전환(0.18s)이 끝난 뒤에도 자리를 한 번 더 맞춘다
    [120, 300].forEach((t) => setTimeout(placeStageControls, t));
  }
  function hidePanel() { const p = panel(); if (p) p.classList.remove('show'); }

  function nudgeThickness(el, d) {
    const pts = parsePts(el.dataset.areaPts);
    if (!pts) return;
    pushAreaHistory(el);
    // 위쪽 점은 위로, 아래쪽 점은 아래로 → 두께
    if (SCHEME === 'B') {
      [0, 1, 2, 3].forEach((i) => { pts[i][1] -= d; });
      [5, 6, 7].forEach((i) => { pts[i][1] += d; });
    } else {
      [1, 2, 3].forEach((i) => { pts[i][1] -= d; });
      [5, 6, 7].forEach((i) => { pts[i][1] += d; });
    }
    el.dataset.areaPts = JSON.stringify(pts.map((q) => [+q[0].toFixed(4), +q[1].toFixed(4)]));
    syncWarped(el); paintOutline(el); renderWarp(el);
  }

  function rotateBy(el, deg) {
    pushAreaHistory(el);
    const rot = num(el.dataset.rot, 0) + deg;
    el.dataset.rot = String(Math.round(rot * 10) / 10);
    el.style.transform = 'rotate(' + (Math.round(rot * 10) / 10) + 'deg)';
    paintOutline(el);
  }

  function resetShape(el) {
    const src = parsePts(el.dataset.areaSrc);
    if (!src) return;
    pushAreaHistory(el);
    el.dataset.areaPts = el.dataset.areaSrc;
    syncWarped(el);
    paintOutline(el);
    const c = el.querySelector('.area-canvas');
    if (c) c.getContext('2d').clearRect(0, 0, c.width, c.height);
  }

  /* ---------------------------------------------------------- open/close */
  async function open(el) {
    if (!el) { alert('먼저 조정할 눈썹을 선택해 주세요.'); return; }
    if (el.classList.contains('existing-hair-fixed')) {
      alert('기존 눈썹 레이어는 조정할 수 없어요. 디자인 눈썹을 선택해 주세요.');
      return;
    }
    if (editEl && editEl !== el) close();
    // 눈썹 선택창이 열려 있으면 먼저 닫는다 → 패널이 사진 위 눈썹을 가리지 않는다
    closeSheet();
    editEl = el;
    el.classList.add('area-editing');
    const art = await prepare(el);
    if (!art) {
      el.classList.remove('area-editing');
      editEl = null;
      alert('눈썹 이미지를 읽지 못해 영역 조정을 열 수 없어요.');
      return;
    }
    areaPast.length = 0; areaFuture.length = 0;
    buildOutline(el);
    syncWarped(el);
    renderWarp(el);
    focusBrow(el);
    const cb = doc.getElementById('colorbar');
    if (cb) { cb.classList.remove('show'); cb.style.removeProperty('display'); }
    const ly = doc.getElementById('layers');
    if (ly) ly.classList.remove('show');
    showPanel();
    updateToggle();
    lastZoom = zoomNow();
    el.style.setProperty('--ap-hs', (6 / lastZoom) + 'px');
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  function close() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (editEl) {
      editEl.classList.remove('area-editing');
      editEl.querySelectorAll('.area-outline,.area-handle').forEach((n) => n.remove());
      if (editEl.dataset.areaOn !== '1') {
        const img = editEl.querySelector('img');
        if (img) img.style.visibility = '';
      }
    }
    editEl = null;
    dragIndex = -1;
    areaPast.length = 0; areaFuture.length = 0;
    hidePanel();
    updateToggle();
  }

  function tick() {
    rafId = requestAnimationFrame(tick);
    if (!editEl || !editEl.isConnected) return;
    const z = zoomNow();
    if (Math.abs(z - lastZoom) > 0.001) {
      lastZoom = z;
      editEl.style.setProperty('--ap-hs', (6 / z) + 'px');
      paintOutline(editEl);
    }
  }

  function updateToggle() {
    const b = doc.getElementById('areaAdjustV201');
    if (!b) return;
    const on = !!editEl;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.textContent = on ? '✓ 영역 조정 완료' : '눈썹 영역 조정';
    syncButtonVisible();
  }

  const selectedBrow = () => doc.querySelector('#world .brow.selected') || doc.querySelector('.brow.selected');

  /* v20.10 ── 사진을 불러온 일반 편집 상태에서도 늘 보인다(눈썹 선택과 무관).
   * (이전에는 눈썹을 선택했을 때만 보여서 '버튼이 사라졌다'로 보였다.) */
  function syncButtonVisible() {
    const b = doc.getElementById('areaAdjustV201');
    if (!b) return;
    b.removeAttribute('hidden');
  }

  function toggle() {
    const el = selectedBrow();
    if (!el) { alert('먼저 조정할 눈썹을 선택해 주세요.'); return; }
    if (editEl) close(); else open(el);
  }

  /* ---------------------------------------------- 화면 위 자리 잡기 (v20.3)
   * 1) 하단 시트가 올라오면 '눈썹 영역 조정' 버튼과 조정 패널도 그 위로 올린다.
   * 2) 상단 편집줄이 뜨면 '기존 눈썹 분리' 줄(#automaticStatus)을 숨긴다.
   * 3) 확대를 처음 상태로 되돌리는 버튼을 되돌리기 버튼 옆에 둔다. */
  function sheetTopOnScreen() {
    const stage = doc.getElementById('stage');
    if (!stage) return null;
    const sheet = doc.getElementById('sheet');
    const stageRect = stage.getBoundingClientRect();
    const sheetRect = sheet ? sheet.getBoundingClientRect() : null;
    const visible = !!sheetRect && sheetRect.height > 0 && sheetRect.width > 0;
    // 시트가 닫혀 있으면 사진 아래 빈 자리를 다 써서 하단 버튼줄 바로 위까지 내린다.
    let closedTop = window.innerHeight;
    const bc = doc.getElementById('bottomControls');
    if (bc) {
      const r = bc.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) closedTop = r.top;
    }
    return { stageRect, panelTop: visible ? Math.min(stageRect.bottom, sheetRect.top) : closedTop };
  }

  function placeStageControls() {
    const geo = sheetTopOnScreen();
    if (!geo) return;
    const b = doc.getElementById('areaAdjustV201');
    if (b && b.parentElement && b.parentElement.id === 'stage') {
      b.style.bottom = Math.max(10, geo.stageRect.bottom - geo.panelTop + 4) + 'px';
      b.style.zIndex = '2147483000';
    }
    const p = panel();
    if (p && p.classList.contains('show')) {
      const limit = Math.max(80, Math.round(window.innerHeight - geo.panelTop) + 8);
      p.style.bottom = limit + 'px';
    }
  }

  function syncEditbarState() {
    const edit = doc.getElementById('editbar');
    if (!edit) return;
    doc.body.classList.toggle('area-editbar-open', edit.classList.contains('show'));
  }

  function installZoomReset() {
    const controls = doc.getElementById('photoHistoryControls');
    if (!controls || doc.getElementById('zoomResetV203')) return;
    const b = doc.createElement('button');
    b.id = 'zoomResetV203';
    b.type = 'button';
    b.textContent = '확대 초기화';
    b.title = '확대·이동을 처음 상태로';
    b.setAttribute('aria-label', '확대·이동을 처음 상태로');
    b.style.cssText = 'height:29px;padding:0 9px;border:1px solid #d9eef8;border-radius:14px;background:#fffffff0;color:#4caedc;font:700 11px -apple-system,BlinkMacSystemFont,sans-serif;white-space:nowrap;touch-action:manipulation';
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      const api = window.suriViewV201;
      if (api && api.set) api.set(1, 0, 0);
    });
    /* v20.11 ── '확대 초기화'는 되돌리기 바로 앞(왼쪽 묶음의 끝)에 둔다.
       맨 앞에 넣으면 다음 차례에 '눈썹 영역 조정'이 그 앞으로 들어가 순서가 흔들린다. */
    const undoAnchor = doc.getElementById('globalUndoV185');
    if (undoAnchor && undoAnchor.parentElement === controls) controls.insertBefore(b, undoAnchor);
    else controls.appendChild(b);
  }

  function watchLayout() {
    const stage = doc.getElementById('stage'), sheet = doc.getElementById('sheet'), editbar = doc.getElementById('editbar');
    const sync = () => { syncEditbarState(); placeStageControls(); installZoomReset(); syncButtonVisible(); };
    sync();
    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver(sync);
      if (stage) ro.observe(stage);
      if (sheet) ro.observe(sheet);
      window.__areaV203LayoutRO = ro;
    }
    if ('MutationObserver' in window) {
      if (sheet) new MutationObserver(sync).observe(sheet, { attributes: true, attributeFilter: ['class', 'style'] });
      if (editbar) new MutationObserver(sync).observe(editbar, { attributes: true, attributeFilter: ['class', 'style'] });
    }
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
  }

  /* ---------------------------------------------------------- lifecycle */
  /* v20.10 ── '눈썹 영역 조정' 버튼은 사진 위 플로팅 줄(#photoHistoryControls)에서
   * '확대 초기화' 바로 왼쪽에 붙는다. 사진을 불러온 편집 화면이면 눈썹을 고르지 않아도
   * 늘 보이고, 사진이 없을 때는 이 줄 자체가 숨겨지므로 같이 숨는다. */
  function installButton() {
    const controls = doc.getElementById('photoHistoryControls');
    if (!controls) return;
    let b = doc.getElementById('areaAdjustV201');
    if (!b) {
      b = doc.createElement('button');
      b.id = 'areaAdjustV201';
      b.className = 'area-row-button';
      b.type = 'button';
      b.addEventListener('pointerdown', (e) => e.stopPropagation());
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); toggle(); });
    }
    /* v20.11 ── '눈썹 영역 조정'은 이 줄의 맨 왼쪽에 고정한다.
       Guide ON 일 때 '대각선 +'가 그 오른쪽에 붙으므로, 켜고 꺼도 버튼이 밀리지 않는다. */
    if (b.parentElement !== controls) {
      controls.insertBefore(b, controls.firstChild);
    } else if (controls.firstElementChild !== b) {
      controls.insertBefore(b, controls.firstChild);
    }
    /* 이 함수는 body 변화를 지켜보는 옵서버에서도 불리므로, 값이 같으면 DOM을 건드리지 않는다
       (건드리면 옵서버가 다시 불려 끝없이 도는 고리가 된다). */
    const label = editEl ? '✓ 영역 조정 완료' : '눈썹 영역 조정';
    if (b.textContent !== label) b.textContent = label;
    if (b.getAttribute('aria-label') !== '눈썹 영역 조정') b.setAttribute('aria-label', '눈썹 영역 조정');
    const pressed = editEl ? 'true' : 'false';
    if (b.getAttribute('aria-pressed') !== pressed) b.setAttribute('aria-pressed', pressed);
  }

  /* 선택 상태(눈썹 .selected 추가/해제, 눈썹 추가/삭제)를 지켜보며 버튼 표시를 맞춘다 */
  function watchSelection() {
    const w = doc.getElementById('world');
    if (!w) return;
    syncButtonVisible();
    if (!('MutationObserver' in window) || w.dataset.areaSelWatched === '1') return;
    w.dataset.areaSelWatched = '1';
    const mo = new MutationObserver(() => syncButtonVisible());
    mo.observe(w, { attributes: true, attributeFilter: ['class'], subtree: true, childList: true });
    window.__areaV201SelObserver = mo;
    doc.addEventListener('pointerup', () => setTimeout(syncButtonVisible, 0), true);
    doc.addEventListener('click', () => setTimeout(syncButtonVisible, 0), true);
  }

  const STYLE = `
.brow.area-editing .rh{display:none!important}
.brow.area-editing.selected:after{display:none!important}
.brow.area-editing{z-index:13}
.area-canvas{position:absolute;left:-50%;top:-50%;width:200%;height:200%;pointer-events:none;z-index:1;display:block}
.area-outline{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:3;overflow:visible;display:block}
.area-outline polygon{fill:rgba(224,69,124,.04);stroke:#e0457c;stroke-width:0.225;stroke-dasharray:2.5 2;vector-effect:non-scaling-stroke}
.area-handle{position:absolute!important;width:var(--ap-hs,6px)!important;height:var(--ap-hs,6px)!important;min-width:0!important;padding:0!important;margin:0!important;border-radius:50%!important;border:1px solid #e0457c!important;background:#fff!important;transform:translate(-50%,-50%)!important;z-index:6!important;box-shadow:0 0.5px 2px #0002!important;touch-action:none!important;display:block!important;box-sizing:border-box!important;pointer-events:none!important}
.area-handle.area-top{margin-top:calc(var(--ap-hs,6px) * -0.42)!important}
.area-handle.area-bot{margin-top:calc(var(--ap-hs,6px) * 0.42)!important}
#areaAdjustV201.area-row-button{position:static;flex:0 0 auto;height:29px;min-width:0;padding:0 9px;border-radius:14px;border:1px solid #d9eef8;background:rgba(255,255,255,.94);color:#4caedc;font:700 11px -apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Noto Sans KR',sans-serif;line-height:27px;white-space:nowrap;box-shadow:none;cursor:pointer;pointer-events:auto;touch-action:manipulation}
#areaAdjustV201[hidden]{display:none!important}
/* 상단 편집줄(반전·레이어·컬러·지우기)이 뜨면 뒤의 '기존 눈썹 분리' 줄은 쉰다. */
body.area-editbar-open #automaticStatus{display:none!important}
#zoomResetV203{flex:0 0 auto}
.area-handle.area-top{background:#fff!important;border-color:#e0457c!important}
.area-handle.area-bot{background:#eaf4fc!important;border-color:#3f8fd0!important}
.area-handle.area-mid{background:#f3edff!important;border-color:#7a4bd0!important}
#areaAdjustV201.on{background:#e8f7fd!important;border-color:#72c7f2!important;color:#22688f!important}
#editbar.show{flex-wrap:wrap!important;row-gap:4px!important}
#editbar.show #areaAdjustV201{order:-1}
.area-panel{display:none;position:fixed;left:8px;right:8px;bottom:calc(100px + env(safe-area-inset-bottom));z-index:1000002;background:#fff;border:1px solid #f0dce3;border-radius:16px;padding:9px 10px;box-shadow:0 8px 24px #0002;font-family:-apple-system,BlinkMacSystemFont,"Noto Sans KR",sans-serif}
.area-panel.show{display:block}
.area-panel .ap-head{display:flex;align-items:center;justify-content:space-between;font-size:13px;color:#262124;margin-bottom:4px}
.area-panel .ap-close{border:0;background:transparent;font-size:15px;color:#9d9095;padding:2px 6px}
.area-panel .ap-hint{font-size:11px;line-height:1.45;color:#7c6f74;margin-bottom:7px}
.area-panel .ap-row{display:flex;gap:5px;margin-top:5px;flex-wrap:wrap}
.area-panel .ap-row button{flex:1 0 auto;min-width:0;height:34px;border:1px solid #d9eef8;background:#f4fbfe;color:#4caedc;border-radius:10px;font-size:12px;font-weight:700;padding:0 8px;white-space:nowrap}
/* 하단 4버튼(원본복원·원본비교·가이드제거·완료)은 390px 한 줄에 들어가게. 버튼 폭은 글자 길이에 맞추고, 좁은 화면·긴 번역은 다음 줄로 넘긴다. */
.area-panel .ap-row.ap-row-4{gap:4px}
.area-panel .ap-row.ap-row-4 button{font-size:11.5px;padding:0 5px;letter-spacing:0;touch-action:none;-webkit-user-select:none;user-select:none}
/* 하단 4버튼(원본복원·원본비교·가이드제거·완료)은 앱 기본 하늘색 버튼 한 가지 색으로 통일한다. */
.area-panel .ap-row .ap-reset,.area-panel .ap-row .ap-compare,.area-panel .ap-row .ap-guide,.area-panel .ap-row .ap-done{border:1px solid #d9eef8;background:#e8f7fd;color:#4caedc}
/* 누르고 있는 동안(원본비교·가이드제거의 on 포함)은 살짝 진해지는 피드백. */
.area-panel .ap-row .ap-reset:active,.area-panel .ap-row .ap-compare:active,.area-panel .ap-row .ap-guide:active,.area-panel .ap-row .ap-done:active,.area-panel .ap-row .ap-compare.on,.area-panel .ap-row .ap-guide.on{background:#d2ecfa;border-color:#a6daf2;color:#2f8fbf}
body.v133-erasing .area-panel,.area-panel[hidden]{display:none!important}
`;

  function install() {
    const st = doc.createElement('style');
    st.id = 'area-v201-style';
    st.textContent = STYLE;
    doc.head.appendChild(st);
    installButton();
    watchLayout();
    watchSelection();
    // editbar가 동적으로 생성되는 경우에도 영역 조정 버튼을 붙인다.
    if (doc.body && 'MutationObserver' in window) {
      const areaButtonObserver = new MutationObserver(() => { installButton(); installZoomReset(); syncEditbarState(); syncButtonVisible(); });
      areaButtonObserver.observe(doc.body, { childList: true, subtree: true });
      window.__areaV201ButtonObserver = areaButtonObserver;
    }

    // 선택이 바뀌거나 다른 곳을 누르면 조정 모드 종료.
    // 사진 위 플로팅 줄(되돌리기·확대 초기화 등)과 상단 편집줄은 조정을 닫지 않는다.
    doc.addEventListener('pointerdown', (e) => {
      if (!editEl) return;
      const t = e.target;
      if (t.closest && (t.closest('#areaAdjustPanelV201') || t.closest('#editbar') || t.closest('#areaAdjustV201')
        || t.closest('#photoHistoryControls') || t.closest('#globalUndoV185') || t.closest('#globalRedo')
        || t.closest('#zoomResetV203'))) return;
      // 조절점은 눈썹 박스 밖으로 살짝 나가 있을 수 있으므로 위치로 먼저 집는다
      const i = pickHandle(e.clientX, e.clientY);
      if (i >= 0 && !(t.closest && t.closest('.rh'))) {
        e.preventDefault(); e.stopPropagation();
        startDrag(i, e);
        return;
      }
      if (editEl.contains(t)) return;
      close();
    }, true);

    // 실행 취소/되돌리기로 레이어가 다시 만들어지면 변형을 복원
    const w = doc.getElementById('world');
    if (w && 'MutationObserver' in window) {
      const mo = new MutationObserver((list) => {
        if (editEl && !editEl.isConnected) close();
        list.forEach((mu) => {
          mu.addedNodes.forEach((n) => {
            if (!(n instanceof HTMLElement)) return;
            const el = n.classList && n.classList.contains('brow') ? n : n.querySelector && n.querySelector('.brow');
            if (!el) return;
            el.querySelectorAll('.area-outline,.area-handle,.area-canvas').forEach((x) => {
              if (el !== editEl) x.remove();
            });
            if (el.dataset.areaOn === '1' && parsePts(el.dataset.areaSrc) && !isIdentity(parsePts(el.dataset.areaSrc), parsePts(el.dataset.areaPts) || parsePts(el.dataset.areaSrc))) {
              prepare(el).then(() => {
                if (!el.isConnected) return;
                syncWarped(el); renderWarp(el);
              });
              if (el.dataset.intensity && el.querySelector('img')) {
                // 밝기 변경 시 캔버스도 같은 투명도 유지
              }
            }
          });
        });
      });
      mo.observe(w, { childList: true, subtree: false });
    }

    // 크기가 바뀌면 다시 그린다
    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver((entries) => {
        entries.forEach((en) => {
          const el = en.target;
          if (!el.dataset.areaOn && el !== editEl) return;
          clearTimeout(el._areaResizeT);
          el._areaResizeT = setTimeout(() => {
            if (!el.isConnected) return;
            prepare(el).then(() => {
              if (!el.isConnected) return;
              syncWarped(el);
              if (el === editEl) paintOutline(el);
              if (el.dataset.areaOn === '1') renderWarp(el);
            });
          }, 120);
        });
      });
      window.__areaV201RO = ro;
      const watch = () => doc.querySelectorAll('#world .brow').forEach((el) => ro.observe(el));
      watch();
      if (w && 'MutationObserver' in window) new MutationObserver(watch).observe(w, { childList: true });
    }

    // 투명도 슬라이더를 움직이면 캔버스도 따라간다
    doc.addEventListener('input', (e) => {
      if (e.target && e.target.id === 'intensity') setTimeout(syncCanvasLook, 0);
    }, true);

    // 반전 버튼은 img만 뒤집으므로, 조정된 눈썹의 캔버스도 같이 뒤집는다
    doc.addEventListener('click', (e) => {
      if (e.target && e.target.closest && e.target.closest('#flip')) setTimeout(syncCanvasLook, 0);
    }, true);

    // 레이어 복사/반전 후에도 dataset 이 남아 있으면 다시 그린다
    doc.addEventListener('pointerup', () => {
      if (!editEl) return;
      paintOutline(editEl);
    }, true);

    /* 영역 조정 중에는 [되돌리기]가 조절점 이동을 되돌리고 창을 닫지 않는다.
       (레이어를 통째로 다시 만드는 전역 되돌리기는 조정 중에는 실행하지 않는다.) */
    doc.addEventListener('click', (e) => {
      if (!editEl) return;
      const t = e.target;
      if (!t.closest) return;
      const undo = t.closest('#globalUndoV185');
      const redo = t.closest('#globalRedo');
      if (!undo && !redo) return;
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
      if (undo) undoArea(); else redoArea();
    }, true);
  }

  window.suriAreaV201 = { open, close, toggle, scheme: SCHEME, version: '20.3' };

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', install, { once: true });
  else install();
})();
