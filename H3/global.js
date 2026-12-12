/* 어시핏 해외 동의서·기록지 — 작성·저장·인쇄(PDF)
 * 데이터: H3/global-docs.js (window.ASFIT_GLOBAL_DOCS)
 */
(function () {
  'use strict';
  var STORE = 'assifit_global_docs_v1';
  var DATA = window.ASFIT_GLOBAL_DOCS || {};
  var byId = function (id) { return document.getElementById(id); };

  function readLang() {
    try { var v = String(localStorage.getItem('assifit_lang') || 'ko').toLowerCase(); return ['ko', 'en', 'ja', 'zh'].indexOf(v) >= 0 ? v : 'ko'; } catch (e) { return 'ko'; }
  }
  var uiLang = readLang();
  var params = new URLSearchParams(location.search);
  var country = params.get('country') && DATA[params.get('country')] ? params.get('country') : 'US';
  var docId = params.get('doc') || (DATA[country].docs[0] && DATA[country].docs[0].id);

  /* 화면 문구(도구 영역) */
  var UI = {
    back: { ko: '홈으로', en: 'Home', ja: 'ホームへ', zh: '返回首页' },
    title: { ko: '해외 동의서 · 기록지', en: 'Global consent & charts', ja: '海外の同意書・記録書', zh: '海外同意书·记录表' },
    save: { ko: '임시 저장', en: 'Save draft', ja: '一時保存', zh: '保存草稿' },
    saved: { ko: '이 기기에 저장했습니다.', en: 'Saved on this device.', ja: 'この端末に保存しました。', zh: '已保存在本设备。' },
    print: { ko: '인쇄 · PDF 저장', en: 'Print · Save as PDF', ja: '印刷・PDF保存', zh: '打印·保存 PDF' },
    reset: { ko: '입력 지우기', en: 'Clear entries', ja: '入力を消す', zh: '清空填写' },
    resetAsk: { ko: '이 문서에 입력한 내용을 모두 지울까요?', en: 'Clear everything entered in this document?', ja: 'この書類に入力した内容をすべて消しますか？', zh: '要清空本文件填写的内容吗？' },
    koNote: {
      ko: '한국어로 보시는 중입니다. 아래 문서는 해당 국가 법령에 맞춰 그 나라 언어로 표시됩니다. 정식 출시 전 현지 변호사 검토가 필요합니다.',
      en: '', ja: '', zh: ''
    },
    draft: { ko: '변호사 검토 전 초안입니다.', en: 'Draft — pending local legal review.', ja: '弁護士確認前の草案です。', zh: '草案，须经当地律师审核。' },
    fieldsHint: { ko: '빈칸을 눌러 작성하세요. 입력 내용은 이 기기에만 저장됩니다.', en: 'Fill in the blanks. Entries are stored only on this device.', ja: '空欄を入力してください。入力内容はこの端末にのみ保存されます。', zh: '请填写空白处。填写内容仅保存在本设备。' }
  };
  function t(key) {
    var v = UI[key];
    if (!v) return key;
    return v[uiLang] || v.en || key;
  }

  function loadStore() {
    try { return JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveStore(obj) {
    try { localStorage.setItem(STORE, JSON.stringify(obj)); } catch (e) {}
  }
  var store = loadStore();
  function bucket() {
    store[country] = store[country] || {};
    store[country][docId] = store[country][docId] || {};
    return store[country][docId];
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function md(s) {
    return esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  }

  function currentDoc() {
    var docs = DATA[country].docs;
    for (var i = 0; i < docs.length; i++) if (docs[i].id === docId) return docs[i];
    return docs[0];
  }

  function render() {
    var d = DATA[country];
    var doc = currentDoc();
    byId('gTitle').textContent = t('title');
    byId('gBack').textContent = '← ' + t('back');
    byId('gSave').textContent = t('save');
    byId('gPrint').textContent = t('print');
    byId('gReset').textContent = t('reset');
    byId('gKoNote').textContent = uiLang === 'ko' ? t('koNote') : '';
    byId('gKoNote').hidden = uiLang !== 'ko';
    byId('gDraft').textContent = t('draft');
    byId('gHint').textContent = t('fieldsHint');

    /* 국가 탭 */
    var cTabs = byId('gCountries');
    cTabs.innerHTML = Object.keys(DATA).map(function (code) {
      var c = DATA[code];
      var label = (c.label && (c.label[uiLang] || c.label.en)) || code;
      return '<button type="button" class="g-tab' + (code === country ? ' on' : '') + '" data-country="' + code + '">' + esc(label) + '</button>';
    }).join('');
    /* 문서 탭 */
    var dTabs = byId('gDocs');
    dTabs.innerHTML = d.docs.map(function (x) {
      return '<button type="button" class="g-doc-tab' + (x.id === doc.id ? ' on' : '') + '" data-doc="' + esc(x.id) + '">' + esc(x.title) + '</button>';
    }).join('');

    byId('gDocTitle').textContent = doc.title;
    if (doc.subtitle) { byId('gDocSub').textContent = doc.subtitle; byId('gDocSub').hidden = false; } else byId('gDocSub').hidden = true;

    var host = byId('gBody');
    host.innerHTML = renderBlocks(doc.blocks);
    var values = bucket();
    host.querySelectorAll('[data-k]').forEach(function (el) {
      var k = el.getAttribute('data-k');
      if (values[k] != null) {
        if (el.type === 'checkbox') el.checked = !!values[k];
        else el.value = values[k];
      }
      var ev = el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'radio' ? 'change' : 'input';
      el.addEventListener(ev, function () {
        var b = bucket();
        b[k] = el.type === 'checkbox' ? el.checked : el.value;
        saveStore(store);
      });
    });
    host.querySelectorAll('[data-k]').forEach(function (el) {
      if (el.type === 'radio') {
        var k = el.getAttribute('data-k');
        if (values[k] === el.value) el.checked = true;
      }
    });
    window.scrollTo(0, 0);
  }

  function inputFor(f, extraClass) {
    var k = docId + '.' + f.id;
    var cls = 'g-in' + (extraClass ? ' ' + extraClass : '');
    if (f.type === 'area') return '<textarea class="' + cls + '" data-k="' + esc(k) + '" rows="' + (f.rows || 2) + '" placeholder="' + esc(f.placeholder || '') + '"></textarea>';
    if (f.type === 'select') {
      return '<select class="' + cls + '" data-k="' + esc(k) + '"><option value=""></option>' + (f.options || []).map(function (o) { return '<option value="' + esc(o) + '">' + esc(o) + '</option>'; }).join('') + '</select>';
    }
    if (f.type === 'check') return '<label class="g-check-inline"><input type="checkbox" data-k="' + esc(k) + '"> ' + esc(f.label || '') + '</label>';
    var inputType = f.type === 'tel' ? 'tel' : 'text';
    var ph = f.type === 'date' ? 'YYYY-MM-DD' : (f.placeholder || '');
    var extra = f.type === 'date' ? ' inputmode="numeric"' : '';
    return '<input class="' + cls + '" type="' + inputType + '"' + extra + ' data-k="' + esc(k) + '" placeholder="' + esc(ph) + '">';
  }

  function renderBlocks(blocks) {
    return blocks.map(function (b) {
      if (b.t === 'h') return '<h3 class="g-h">' + md(b.text) + '</h3>';
      if (b.t === 'h2') return '<h2 class="g-h2">' + md(b.text) + '</h2>';
      if (b.t === 'p') return '<p class="g-p">' + md(b.text) + '</p>';
      if (b.t === 'warn') return '<div class="g-warn">' + md(b.text) + '</div>';
      if (b.t === 'ul') return '<ul class="g-ul">' + b.items.map(function (x) { return '<li>' + md(x) + '</li>'; }).join('') + '</ul>';
      if (b.t === 'fields') {
        return '<div class="g-fields">' + b.items.map(function (f) {
          return '<label class="g-field' + (f.wide ? ' wide' : '') + '"><span>' + md(f.label) + '</span>' + inputFor(f) + '</label>';
        }).join('') + '</div>';
      }
      if (b.t === 'checks') {
        return '<div class="g-checks">' + b.items.map(function (f) {
          return '<label class="g-check"><input type="checkbox" data-k="' + esc(docId + '.' + f.id) + '"> <span>' + md(f.label) + '</span></label>';
        }).join('') + '</div>';
      }
      if (b.t === 'yn') {
        var head = b.head || ['#', '', 'Yes', 'No', 'Not sure', 'Details'];
        return '<table class="g-table g-yn"><thead><tr>' + head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          b.items.map(function (item, i) {
            return '<tr><td class="num">' + (i + 1) + '</td><td class="q">' + md(item.q) + '</td>' +
              ['yes', 'no', 'unsure'].map(function (v) {
                return '<td class="pick"><input type="radio" name="' + esc(docId + '.' + item.id) + '" data-k="' + esc(docId + '.' + item.id) + '" value="' + v + '"></td>';
              }).join('') +
              '<td><input class="g-in" data-k="' + esc(docId + '.' + item.id + '.detail') + '"></td></tr>';
          }).join('') + '</tbody></table>';
      }
      if (b.t === 'table') {
        return '<table class="g-table"><thead><tr>' + b.head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          b.rows.map(function (row, ri) {
            return '<tr>' + row.map(function (cell, ci) {
              if (ci === 0) return '<td class="label">' + md(cell) + '</td>';
              var f = b.inputs && b.inputs[ri] ? b.inputs[ri][ci] : null;
              var id = f || ('r' + ri + 'c' + ci);
              return '<td><input class="g-in" data-k="' + esc(docId + '.' + id) + '"></td>';
            }).join('') + '</tr>';
          }).join('') + '</tbody></table>';
      }
      if (b.t === 'sign') {
        return '<table class="g-table g-sign"><thead><tr><th></th><th>' + esc(b.nameLabel || 'Name') + '</th><th>' + esc(b.signLabel || 'Signature') + '</th><th>' + esc(b.dateLabel || 'Date / time') + '</th></tr></thead><tbody>' +
          b.items.map(function (s, i) {
            return '<tr><td class="label">' + md(s) + '</td>' +
              '<td><input class="g-in" data-k="' + esc(docId + '.sign' + i + '.name') + '"></td>' +
              '<td><input class="g-in" data-k="' + esc(docId + '.sign' + i + '.sign') + '"></td>' +
              '<td><input class="g-in" inputmode="numeric" placeholder="YYYY-MM-DD" data-k="' + esc(docId + '.sign' + i + '.date') + '"></td></tr>';
          }).join('') + '</tbody></table>';
      }
      if (b.t === 'pagebreak') return '<div class="g-break"></div>';
      return '';
    }).join('');
  }

  byId('gBack').addEventListener('click', function () {
    var home = location.pathname.indexOf('/H3/') >= 0 ? '../B1-1/' : './B1-1/';
    location.href = home;
  });
  byId('gSave').addEventListener('click', function () {
    saveStore(store);
    var s = byId('gStatus');
    s.textContent = t('saved');
    setTimeout(function () { s.textContent = ''; }, 2200);
  });
  byId('gPrint').addEventListener('click', function () { saveStore(store); window.print(); });
  byId('gReset').addEventListener('click', function () {
    if (!window.confirm(t('resetAsk'))) return;
    if (store[country]) delete store[country][docId];
    saveStore(store);
    render();
  });
  byId('gCountries').addEventListener('click', function (e) {
    var b = e.target.closest('[data-country]');
    if (!b) return;
    country = b.getAttribute('data-country');
    docId = DATA[country].docs[0].id;
    render();
  });
  byId('gDocs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-doc]');
    if (!b) return;
    docId = b.getAttribute('data-doc');
    render();
  });
  document.addEventListener('assifit:langchange', function () { uiLang = readLang(); render(); });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render, { once: true });
  else render();
})();
