/* ASSIFIT i18n runtime — ko / en / ja / zh
 * 화면에 그려진 한국어 문구를 사전(dict)으로 바꿔 줍니다.
 * 사전은 window.ASFIT_I18N_DICT = { '한국어문구': {en:'…', ja:'…', zh:'…'}, … }
 * 화면이 나중에 다시 그려져도(MutationObserver) 자동으로 다시 번역합니다.
 */
(function () {
  'use strict';
  var KEY = 'assifit_lang';
  var LANGS = ['ko', 'en', 'ja', 'zh'];
  var HTML_LANG = { ko: 'ko', en: 'en', ja: 'ja', zh: 'zh-Hans' };
  var DICT = window.ASFIT_I18N_DICT || (window.ASFIT_I18N_DICT = {});
  window.ASFIT_I18N_DICT = DICT;
  window.ASFIT_DICT_ADD = function (obj) {
    if (!obj) return;
    for (var k in obj) if (Object.prototype.hasOwnProperty.call(obj, k)) DICT[k] = obj[k];
  };
  var PATTERNS = window.ASFIT_I18N_PATTERNS || (window.ASFIT_I18N_PATTERNS = []);
  window.ASFIT_PATTERN_ADD = function (list) { if (list) for (var i = 0; i < list.length; i++) PATTERNS.push(list[i]); };

  var lang = (function () {
    try {
      var v = String(localStorage.getItem(KEY) || 'ko').toLowerCase();
      return LANGS.indexOf(v) >= 0 ? v : 'ko';
    } catch (e) { return 'ko'; }
  })();

  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, TITLE: 1, CODE: 1, PRE: 1 };
  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  var textRec = new WeakMap();
  var attrRec = new WeakMap();
  var writing = false;
  var scheduled = false;

  function dictLookup(key) {
    var e = DICT[key];
    if (!e) return null;
    var v = e[lang];
    return v == null || v === '' ? null : v;
  }
  function patternLookup(key) {
    for (var i = 0; i < PATTERNS.length; i++) {
      var p = PATTERNS[i];
      if (!p || !p.re) continue;
      p.re.lastIndex = 0;
      var m = p.re.exec(key);
      if (!m) continue;
      var out = p.fn(m, lang);
      if (out != null) return out;
    }
    return null;
  }
  function translate(key) {
    if (!key) return null;
    var v = dictLookup(key);
    if (v != null) return v;
    return patternLookup(key);
  }

  function split(str) {
    var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(str);
    if (!m) return { lead: '', key: str, trail: '' };
    return { lead: m[1], key: m[2], trail: m[3] };
  }

  function handleText(node) {
    var cur = node.nodeValue;
    if (cur == null) return;
    var rec = textRec.get(node);
    if (!rec || rec.rendered !== cur) {
      var s = split(cur);
      if (!s.key) return;
      if (lang === 'ko' && !rec) { textRec.set(node, { lead: s.lead, key: s.key, trail: s.trail, rendered: cur }); return; }
      rec = { lead: s.lead, key: s.key, trail: s.trail };
      textRec.set(node, rec);
    }
    var out = lang === 'ko' ? rec.key : translate(rec.key);
    var next = (out == null ? rec.key : out);
    next = rec.lead + next + rec.trail;
    rec.rendered = next;
    if (cur !== next) {
      writing = true;
      node.nodeValue = next;
      writing = false;
    }
  }

  function handleAttrs(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var name = ATTRS[i];
      if (!el.hasAttribute(name)) continue;
      var cur = el.getAttribute(name);
      if (!cur) continue;
      var store = attrRec.get(el) || (attrRec.set(el, {}), attrRec.get(el));
      var rec = store[name];
      if (!rec || rec.rendered !== cur) {
        rec = { key: cur.trim(), rendered: cur };
        store[name] = rec;
      }
      var out = lang === 'ko' ? rec.key : translate(rec.key);
      var next = out == null ? rec.key : out;
      rec.rendered = next;
      if (cur !== next) el.setAttribute(name, next);
    }
    if (el.tagName === 'INPUT') {
      var t = (el.getAttribute('type') || '').toLowerCase();
      if (t === 'button' || t === 'submit' || t === 'reset') {
        var store2 = attrRec.get(el) || (attrRec.set(el, {}), attrRec.get(el));
        var v = el.value;
        if (v) {
          var rec2 = store2.value;
          if (!rec2 || rec2.rendered !== v) { rec2 = { key: v.trim(), rendered: v }; store2.value = rec2; }
          var out2 = lang === 'ko' ? rec2.key : translate(rec2.key);
          var next2 = out2 == null ? rec2.key : out2;
          rec2.rendered = next2;
          if (v !== next2) el.value = next2;
        }
      }
    }
  }

  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { handleText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 11) return;
    if (root.nodeType === 1) {
      if (SKIP_TAGS[root.tagName]) return;
      if (root.hasAttribute && root.hasAttribute('data-i18n-skip')) return;
      handleAttrs(root);
    }
    var child = root.firstChild;
    while (child) {
      var next = child.nextSibling;
      if (child.nodeType === 3) handleText(child);
      else if (child.nodeType === 1 && child.tagName !== 'SCRIPT' && child.tagName !== 'STYLE' && child.tagName !== 'NOSCRIPT' && !(child.hasAttribute && child.hasAttribute('data-i18n-skip'))) {
        handleAttrs(child);
        if (!SKIP_TAGS[child.tagName] && child.firstChild) walkChildren(child);
      }
      child = next;
    }
  }
  function walkChildren(el) {
    var child = el.firstChild;
    while (child) {
      var next = child.nextSibling;
      if (child.nodeType === 3) handleText(child);
      else if (child.nodeType === 1 && child.tagName !== 'SCRIPT' && child.tagName !== 'STYLE' && child.tagName !== 'NOSCRIPT' && !(child.hasAttribute && child.hasAttribute('data-i18n-skip'))) {
        handleAttrs(child);
        if (!SKIP_TAGS[child.tagName] && child.firstChild) walkChildren(child);
      }
      child = next;
    }
  }

  var titleRec = null;
  function applyTitle() {
    var t = document.title;
    if (!t) return;
    if (!titleRec || titleRec.rendered !== t) titleRec = { key: t.trim(), rendered: t };
    var out = lang === 'ko' ? titleRec.key : (translate(titleRec.key) || titleRec.key);
    titleRec.rendered = out;
    if (document.title !== out) document.title = out;
  }

  function applyAll() {
    if (!document.body) return;
    walkChildren(document.body);
    applyTitle();
  }

  function schedule() {
    if (scheduled || writing) return;
    scheduled = true;
    (window.requestAnimationFrame || function (f) { return setTimeout(f, 16); })(function () {
      scheduled = false;
      if (writing) return;
      applyAll();
    });
  }

  function setHtmlLang() {
    document.documentElement.setAttribute('lang', HTML_LANG[lang] || lang);
    document.documentElement.setAttribute('data-asf-lang', lang);
  }

  function injectFont() {
    if (document.getElementById('asfI18nFont')) return;
    var s = document.createElement('style');
    s.id = 'asfI18nFont';
    s.textContent = [
      'html[lang="ja"] body,html[lang="ja"] button,html[lang="ja"] input,html[lang="ja"] select,html[lang="ja"] textarea{font-family:-apple-system,BlinkMacSystemFont,"Hiragino Kaku Gothic ProN","Hiragino Sans","Yu Gothic",sans-serif}',
      'html[lang="zh-Hans"] body,html[lang="zh-Hans"] button,html[lang="zh-Hans"] input,html[lang="zh-Hans"] select,html[lang="zh-Hans"] textarea{font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif}',
      'html[lang="en"] main.app .ads:after{content:"Ad"}',
      'html[lang="ja"] main.app .ads:after{content:"広告"}',
      'html[lang="zh-Hans"] main.app .ads:after{content:"广告"}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function setLang(next, opts) {
    if (LANGS.indexOf(next) < 0) return lang;
    var changed = next !== lang;
    lang = next;
    try { localStorage.setItem(KEY, lang); } catch (e) {}
    setHtmlLang();
    applyAll();
    if (changed && !(opts && opts.silent)) {
      try { document.dispatchEvent(new CustomEvent('assifit:langchange', { detail: { lang: lang } })); } catch (e) {}
    }
    return lang;
  }

  function boot() {
    setHtmlLang();
    injectFont();
    applyAll();
    try {
      var mo = new MutationObserver(function () { schedule(); });
      mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
      var head = document.querySelector('title');
      if (head) new MutationObserver(function () { applyTitle(); }).observe(head, { childList: true, characterData: true, subtree: true });
    } catch (e) {}
  }

  window.assifitI18n = {
    get lang() { return lang; },
    langs: LANGS.slice(),
    setLang: setLang,
    apply: applyAll,
    t: function (key, vars) {
      var out = (lang === 'ko' ? key : translate(key));
      if (out == null) out = key;
      if (vars) for (var k in vars) if (Object.prototype.hasOwnProperty.call(vars, k)) out = out.split('{' + k + '}').join(vars[k]);
      return out;
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
