/* 어시핏 홈 하단 바 — 언어 선택(한국어·English·日本語·中文) + 로그아웃 + 라이트/다크 전환
 * B1-1(라이트) / dark-1(다크) 에서만 동작합니다.
 */
(function () {
  'use strict';
  var KEY_LANG = 'assifit_lang';
  var KEY_THEME = 'assifit_theme';
  var LANGS = [
    { code: 'ko', label: '한국어' },
    { code: 'en', label: 'English' },
    { code: 'ja', label: '日本語' },
    { code: 'zh', label: '中文' }
  ];
  var path = location.pathname;
  var m = path.match(/\/(B1-1|dark-1)\/(index\.html)?$/);
  if (!m) return;
  var current = m[1] === 'dark-1' ? 'dark' : 'light';
  var base = path.slice(0, path.indexOf('/' + m[1] + '/') + 1); /* /hwajang-suri/ */

  function urlFor(theme) {
    if (theme === 'dark') return base + 'dark-1/?theme=dark';
    return base + 'B1-1/?theme=light';
  }
  function readTheme() {
    var q = null;
    try { q = new URLSearchParams(location.search).get('theme'); } catch (e) {}
    var saved = null;
    try { saved = localStorage.getItem(KEY_THEME); } catch (e) {}
    if (q === 'dark' || q === 'light') {
      try { localStorage.setItem(KEY_THEME, q); } catch (e) {}
      if (q !== current) { location.replace(urlFor(q)); return true; }
      try { history.replaceState(null, '', path); } catch (e) {}
      return false;
    }
    if ((saved === 'dark' && current === 'light') || (saved === 'light' && current === 'dark')) {
      location.replace(urlFor(saved));
      return true;
    }
    try { localStorage.setItem(KEY_THEME, current); } catch (e) {}
    return false;
  }
  if (readTheme()) return;

  var lang = 'ko';
  try { var v = String(localStorage.getItem(KEY_LANG) || 'ko').toLowerCase(); if (['ko', 'en', 'ja', 'zh'].indexOf(v) >= 0) lang = v; } catch (e) {}

  var STYLE = [
    '.asf-locale{display:flex;flex-direction:column;align-items:center;gap:9px;margin:0;padding:10px 16px calc(12px + env(safe-area-inset-bottom,0px));border-top:1px solid #e9f0f4;background:transparent;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif}',
    '.asf-locale .asf-lang-row{display:flex;align-items:center;justify-content:center;gap:2px;flex-wrap:wrap}',
    '.asf-locale .asf-lang{border:0;background:transparent;color:#7d949f;font:600 12px/1.2 inherit;padding:7px 9px;border-radius:999px;cursor:pointer;letter-spacing:-.1px}',
    '.asf-locale .asf-lang:active{background:#eef5f8}',
    '.asf-locale .asf-lang[aria-pressed="true"]{color:#c46b84;background:#fdf2f5;box-shadow:inset 0 0 0 1px #f4d8e0}',
    '.asf-locale .asf-sep{color:#c9d6dd;font-size:10px;line-height:1}',
    '.asf-locale .asf-action-row{display:flex;align-items:center;justify-content:center;gap:8px}',
    '.asf-locale .asf-action-row #asfCloud{margin:0!important;position:static!important;font-size:11px!important;padding:7px 13px!important}',
    '.asf-locale .asf-theme{border:1px solid #d7e2e7;background:#fff;color:#54707d;border-radius:999px;padding:7px 13px;font:700 11px/1.2 inherit;cursor:pointer;white-space:nowrap}',
    '.asf-locale .asf-theme:active{background:#eef5f8}',
    'html[data-asf-theme="dark"] .asf-locale{border-top-color:rgba(255,255,255,.08)}',
    'html[data-asf-theme="dark"] .asf-locale .asf-lang{color:#9AA0A8}',
    'html[data-asf-theme="dark"] .asf-locale .asf-lang[aria-pressed="true"]{color:#F06292;background:rgba(240,98,146,.13);box-shadow:inset 0 0 0 1px rgba(240,98,146,.42)}',
    'html[data-asf-theme="dark"] .asf-locale .asf-theme{background:#1C1C1E;border-color:rgba(255,255,255,.16);color:#E6E8EC}',
    'html[data-asf-theme="dark"] .asf-locale .asf-sep{color:#3A3D42}',
    '@media (min-width:700px){.asf-locale{gap:10px;padding:14px 24px 18px}}'
  ].join('');

  function authLangRow() {
    var auth = document.getElementById('asfAuth');
    if (!auth) { setTimeout(authLangRow, 500); return; }
    var row = document.getElementById('asfAuthLang');
    if (!row) {
      row = document.createElement('div');
      row.id = 'asfAuthLang';
      row.className = 'asf-auth-lang';
      row.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:calc(12px + env(safe-area-inset-top,0px));display:none;justify-content:center;align-items:center;gap:2px;z-index:100050;pointer-events:auto;border-radius:999px;padding:4px 6px;' +
        (current === 'dark' ? 'background:rgba(28,28,30,.94);border:1px solid rgba(255,255,255,.16);box-shadow:0 4px 16px #00000066' : 'background:#fff;border:1px solid #e2ecf1;box-shadow:0 4px 16px #1b35451f');
      LANGS.forEach(function (item, i) {
        if (i) {
          var sep = document.createElement('span');
          sep.textContent = '·';
          sep.setAttribute('aria-hidden', 'true');
          sep.setAttribute('data-i18n-skip', '');
          sep.style.cssText = 'color:' + (current === 'dark' ? '#4A4D53' : '#c9d6dd') + ';font-size:10px';
          row.appendChild(sep);
        }
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'asf-lang';
        btn.dataset.lang = item.code;
        btn.setAttribute('data-i18n-skip', '');
        btn.setAttribute('aria-pressed', String(item.code === lang));
        btn.textContent = item.label;
        btn.style.cssText = 'flex:none;width:auto;margin:0;border:0;background:transparent;color:' + (current === 'dark' ? '#C9CDD4' : '#7d949f') + ';font:600 11.5px/1.2 inherit;padding:6px 9px;border-radius:999px;cursor:pointer';
        btn.addEventListener('click', function () { chooseLang(item.code); });
        row.appendChild(btn);
      });
      document.body.appendChild(row);
      var sync = function () { row.style.display = auth.hidden ? 'none' : 'inline-flex'; };
      sync();
      try { new MutationObserver(sync).observe(auth, { attributes: true, attributeFilter: ['hidden', 'style', 'class'] }); } catch (e) {}
      auth.addEventListener('transitionend', sync);
    }
    row.style.display = auth.hidden ? 'none' : 'inline-flex';
    syncPressed();
  }

  function build() {
    document.documentElement.setAttribute('data-asf-theme', current);
    if (!document.getElementById('asfLocaleStyle')) {
      var style = document.createElement('style');
      style.id = 'asfLocaleStyle';
      style.textContent = STYLE;
      document.head.appendChild(style);
    }
    var bar = document.getElementById('asfLangBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'asf-locale';
      bar.id = 'asfLangBar';
      var langRow = document.createElement('div');
      langRow.className = 'asf-lang-row';
      langRow.setAttribute('role', 'group');
      langRow.setAttribute('aria-label', 'Language');
      LANGS.forEach(function (item, i) {
        if (i) {
          var sep = document.createElement('span');
          sep.className = 'asf-sep';
          sep.textContent = '·';
          sep.setAttribute('aria-hidden', 'true');
          sep.setAttribute('data-i18n-skip', '');
          langRow.appendChild(sep);
        }
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'asf-lang';
        btn.dataset.lang = item.code;
        btn.textContent = item.label;
        btn.setAttribute('aria-pressed', String(item.code === lang));
        btn.setAttribute('data-i18n-skip', '');
        btn.addEventListener('click', function () { chooseLang(item.code); });
        langRow.appendChild(btn);
      });
      var actionRow = document.createElement('div');
      actionRow.className = 'asf-action-row';
      var themeBtn = document.createElement('button');
      themeBtn.type = 'button';
      themeBtn.className = 'asf-theme';
      themeBtn.id = 'asfThemeToggle';
      themeBtn.textContent = current === 'light' ? '🌙 다크' : '☀️ 라이트';
      themeBtn.addEventListener('click', function () {
        var next = current === 'light' ? 'dark' : 'light';
        try { localStorage.setItem(KEY_THEME, next); } catch (e) {}
        location.href = urlFor(next);
      });
      var cloud = document.getElementById('asfCloud');
      if (cloud && cloud.parentNode) cloud.parentNode.removeChild(cloud);
      if (cloud) actionRow.appendChild(cloud);
      actionRow.appendChild(themeBtn);
      bar.appendChild(langRow);
      bar.appendChild(actionRow);
      var host = document.querySelector('.home-version');
      var main = document.querySelector('main.app') || document.body;
      if (host && host.parentNode) host.parentNode.insertBefore(bar, host.nextSibling);
      else main.appendChild(bar);
      if (cloud && !cloud.onclick) {
        cloud.addEventListener('click', function () {
          var auth = document.getElementById('asfAuth');
          if (auth) auth.hidden = false;
        });
      }
    }
    authLangRow();
    setTimeout(authLangRow, 400);
    setTimeout(authLangRow, 1200);
    setTimeout(authLangRow, 2500);
    syncPressed();
  }

  function syncPressed() {
    var btns = document.querySelectorAll('.asf-lang');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', String(btns[i].dataset.lang === lang));
  }

  function chooseLang(code) {
    if (code === lang) return;
    lang = code;
    try { localStorage.setItem(KEY_LANG, code); } catch (e) {}
    syncPressed();
    if (window.assifitI18n && typeof window.assifitI18n.setLang === 'function') {
      window.assifitI18n.setLang(code);
    } else {
      location.reload();
    }
    /* 문서·기록지 목록 등 화면별 목록도 언어에 맞춰 다시 그립니다 */
    try { document.dispatchEvent(new CustomEvent('assifit:langchange', { detail: { lang: code } })); } catch (e) {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build, { once: true });
  else build();
})();
