/*!
 * assifit-support.js — 어시핏 고객상담 (버튼형 FAQ 챗봇 + 비공개 문의 전송)
 * 사용: 페이지 </body> 앞에
 *   <script src="https://hybfp7np45-sketch.github.io/hwajang-suri/assifit-support.js?v=support1" defer></script>
 * 서버비 0원: AI 호출 없이 정해진 답변만 보여 주고, 없는 질문은 비공개 문의/이메일로 연결합니다.
 */
(function () {
  'use strict';

  var SUBMIT_URL = 'https://asia-northeast3-makeupsuri-auth-test-16e83.cloudfunctions.net/submitAssifitInquiry';
  var SUPPORT_EMAIL = 'makeupsuri0308@gmail.com';

  var FAQ = [
    {
      id: 'pay',
      label: '이용권·결제',
      intro: '이용권과 결제에 대해 자주 묻는 질문이에요.',
      items: [
        {
          q: '이용권 가격이 얼마인가요?',
          a: '어시핏은 구독이 아니라 한 번 구매하고 계속 쓰는 일회성 이용권이에요. 가격과 결제 페이지는 지금 준비 중이고, 열리면 홈페이지 "이용권" 칸에서 바로 확인하실 수 있어요.'
        },
        {
          q: '결제는 어떻게 하나요?',
          a: '결제 페이지가 열리면 카드 결제로 이용권을 구매하고, 받은 코드(또는 계정)로 앱을 켜면 돼요. 결제 전에 이용약관·환불규정을 꼭 확인해 주세요.'
        },
        {
          q: '프리미엄(구독)은 뭔가요?',
          a: '프리미엄은 고객·예약 관리와 기기 간 동기화까지 쓰는 월 구독 상품이에요. 지금 준비 중이고, 일반(베이직) 이용권은 눈썹·입술 시뮬레이션과 동의서 작성을 웹에서 쓰는 상품이에요.'
        }
      ]
    },
    {
      id: 'device',
      label: '기기 2대·로그인',
      intro: '기기 등록과 로그인에 대해 자주 묻는 질문이에요.',
      items: [
        {
          q: '휴대폰이랑 아이패드를 같이 쓸 수 있나요?',
          a: '네. 이용권 하나에 기기 2대까지 등록돼요. 휴대폰과 태블릿(또는 PC)에서 같은 계정으로 로그인하면 됩니다. 사진은 서버로 올라가지 않고 각 기기에 저장돼요.'
        },
        {
          q: '기기를 바꾸고 싶어요.',
          a: '코드마다 기기 변경 횟수가 정해져 있어요(기본 1회). 새 기기에서 로그인한 뒤 등록된 연락처로 본인 확인을 하면 기기 변경을 도와드려요. 아래 비공개 문의에 코드와 새 기기 정보를 남겨 주세요.'
        },
        {
          q: '로그인이 안 돼요.',
          a: '이메일 주소와 비밀번호를 확인한 뒤 "비밀번호 재설정"으로 한 번 다시 시도해 보세요. 그래도 안 되면 기기 종류, 화면 캡처, 계정 이메일을 비공개 문의로 보내 주시면 바로 확인해 드려요.'
        }
      ]
    },
    {
      id: 'howto',
      label: '사용법(눈썹·입술·기록지)',
      intro: '앱 사용법에 대해 자주 묻는 질문이에요.',
      items: [
        {
          q: '눈썹 시뮬레이션은 어떻게 하나요?',
          a: '사진을 찍거나 불러온 뒤 눈썹 메뉴에서 모양·기법·색상을 골라 겹쳐 볼 수 있어요. "기존 눈썹 분리"를 켜면 지금 눈썹을 살린 채로 기법을 아래에 얹어 비교할 수 있고, 영역 조정으로 위치와 두께도 맞출 수 있어요.'
        },
        {
          q: '입술 컬러는 어떻게 비교하나요?',
          a: '톤업·베이스·포인트 컬러를 조합해 여러 결과를 나란히 비교하고, 마음에 드는 조합은 저장해 상담에 그대로 쓸 수 있어요.'
        },
        {
          q: '기록지·동의서는 어디에 저장되나요?',
          a: '상담하면서 정한 내용을 기록지와 동의서로 정리해 저장하고 인쇄할 수 있어요. 사진과 기록은 기본적으로 기기에 저장되고, 프리미엄에서는 고객·예약·기록이 계정으로 동기화돼 기기를 바꿔도 이어집니다.'
        },
        {
          q: '아이폰·아이패드·PC에서 되나요?',
          a: '네. 설치 없이 웹으로 열리는 방식이라 아이폰·아이패드의 사파리, 안드로이드·PC의 크롬에서 쓸 수 있어요. 화면 크기에 맞춰 배치가 바뀌고, 한 계정으로 기기 2대까지 등록됩니다.'
        }
      ]
    },
    {
      id: 'refund',
      label: '환불·중복결제·선물코드',
      intro: '환불·중복 결제·선물코드에 대해 자주 묻는 질문이에요.',
      items: [
        {
          q: '환불은 어떻게 되나요?',
          a: '이용권을 쓰기 전(활성화 전)에는 환불을 요청할 수 있어요. 앱에서 유료 기능을 쓰기 시작하면 디지털 콘텐츠 제공이 시작된 것으로 보아 환불이 제한될 수 있습니다. 서비스 오류로 정상 이용이 안 되면 오류 화면·발생 시각·계정 이메일을 비공개 문의에 남겨 주시면 복구·이용기간 보정·환불로 처리해 드려요.\n환불 요청은 홈페이지 고객상담의 비공개 문의 게시판(비공개 문의 남기기)으로만 접수해요. 전화나 이메일로는 접수하지 않습니다.'
        },
        {
          q: '선물코드는 어떻게 등록하나요?',
          a: '선물코드는 구매할 때 받은 코드를 계정에 등록하는 방식이에요. 등록 화면을 준비 중이라, 지금은 코드와 로그인 이메일을 비공개 문의로 보내 주시면 등록해 드립니다.'
        },
        {
          q: '중복 결제했어요.',
          a: '홈페이지 고객상담의 비공개 문의 게시판(비공개 문의 남기기)에 결제자명·계정 이메일·결제일·주문번호·결제수단을 남겨 주세요. 중복 결제가 확인되면 중복분을 취소하거나 환불해 드려요. 실제 반영 시점은 카드사·결제대행사에 따라 달라질 수 있어요.\n중복 결제 문의도 이 게시판으로만 접수해요. 전화나 이메일로는 받지 않습니다.'
        }
      ]
    }
  ];

  /* ---------- 작은 도우미 ---------- */
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  function clear(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }

  var css = [
    '.af-chat{text-align:left;background:#f2f8fb;border:1px solid #d5e5ec;border-radius:14px;padding:14px;margin-top:16px}',
    '.af-chat-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}',
    '.af-chat-head strong{color:#31586c;font-size:14px}',
    '.af-chat .af-chat-close{border:0;background:none!important;color:#8aa0ae!important;font-size:20px;line-height:1;cursor:pointer;padding:0 6px!important;font-weight:400!important;box-shadow:none}',
    '.af-chat-log{display:flex;flex-direction:column;gap:8px;max-height:360px;overflow-y:auto;padding:4px 2px}',
    '.af-msg{max-width:88%;border-radius:12px;padding:10px 12px;font-size:14px;line-height:1.6;white-space:pre-line;word-break:break-word}',
    '.af-msg.bot{background:#fff;border:1px solid #dceaf0;color:#3d5f70;align-self:flex-start}',
    '.af-msg.user{background:#328fb9;color:#fff;align-self:flex-end}',
    '.af-chat-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}',
    '.af-chat .af-chip{border:1px solid #bcd8e3!important;background:#fff!important;color:#31586c!important;border-radius:999px;padding:9px 13px;font:inherit;font-size:13px;cursor:pointer;text-align:left;line-height:1.4;font-weight:600;box-shadow:none}',
    '.af-chat .af-chip:hover,.af-chat .af-chip:focus{background:#e6f4fa!important;outline:none}',
    '.af-chat .af-chip.primary{background:#328fb9!important;border-color:#328fb9!important;color:#fff!important}',
    '.af-chat .af-chip.ghost{background:#fff!important;color:#718897!important;border-color:#d5e5ec!important}',
    '.af-form-note{display:block;color:#8aa0ae;font-size:12px;margin-top:8px;white-space:pre-line}',
    '.af-form-note.error{color:#b34d5b}',
    '.af-form-note.ok{color:#2f7d5b}',
    '.af-hp{position:absolute!important;left:-9999px!important;width:1px;height:1px;overflow:hidden}'
  ].join('\n');

  function injectCss() {
    if (document.getElementById('af-support-style')) return;
    var style = el('style');
    style.id = 'af-support-style';
    style.textContent = css;
    document.head.appendChild(style);
  }

  /* ---------- Q&A 보강 (기존 페이지에 3개 항목 추가) ---------- */
  var EXTRA_FAQ = [
    {
      q: '이용권과 환불은 어떻게 되나요?',
      a: '어시핏은 한 번 구매하고 계속 쓰는 일회성 이용권이에요(가격·결제 페이지 준비 중). 이용권을 쓰기 전에는 환불을 요청할 수 있고, 유료 기능을 쓰기 시작하면 디지털 콘텐츠 제공이 시작된 것으로 보아 환불이 제한될 수 있어요. 오류로 정상 이용이 안 되면 계정 이메일과 오류 화면을 남겨 주시면 복구·보정·환불로 처리해 드립니다. 환불 요청은 홈페이지 고객상담의 비공개 문의 게시판(비공개 문의 남기기)으로만 접수합니다. 전화나 이메일로는 접수하지 않아요.'
    },
    {
      q: '중복 결제했어요.',
      a: '홈페이지 고객상담의 비공개 문의 게시판(비공개 문의 남기기)에 결제자명·계정 이메일·결제일·주문번호·결제수단을 남겨 주세요. 중복 결제가 확인되면 중복분을 취소하거나 환불해 드립니다. 실제 반영 시점은 카드사·결제대행사에 따라 달라질 수 있어요. 중복 결제 문의도 이 게시판으로만 접수합니다. 전화나 이메일로는 받지 않아요.'
    },
    {
      q: '선물코드는 어떻게 등록하나요?',
      a: '선물코드는 구매할 때 받은 코드를 계정에 등록하는 방식이에요. 등록 화면을 준비 중이라, 지금은 코드와 로그인 이메일을 아래 비공개 문의로 보내 주시면 등록해 드립니다.'
    },
    {
      q: '아이폰·아이패드·PC에서도 쓸 수 있나요?',
      a: '네. 설치 없이 웹으로 열리는 방식이라 아이폰·아이패드 사파리, 안드로이드·PC 크롬에서 쓸 수 있어요. 한 계정으로 기기 2대까지 등록되고, 사진은 서버에 올라가지 않고 각 기기에 저장됩니다.'
    }
  ];

  function enhanceFaq() {
    var box = document.querySelector('.support-qa');
    if (!box || box.querySelector('[data-af-faq="extra"]')) return;
    EXTRA_FAQ.forEach(function (item) {
      var d = document.createElement('details');
      d.setAttribute('data-af-faq', 'extra');
      var s = document.createElement('summary');
      s.textContent = item.q;
      var p = document.createElement('p');
      p.textContent = item.a;
      d.appendChild(s);
      d.appendChild(p);
      box.appendChild(d);
    });
  }

  /* ---------- 버튼형 챗봇 ---------- */
  var chatLog = null;
  var actions = null;
  var greeted = false;

  function scrollToInquiry() {
    var form = document.getElementById('inquiryForm') || document.querySelector('.support-inquiry');
    if (!form) return;
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    var first = form.querySelector('input:not([type="hidden"]):not(.af-hp), textarea');
    if (first) setTimeout(function () { try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); } }, 350);
  }

  function addMessage(text, who) {
    if (!chatLog) return;
    var m = el('div', 'af-msg ' + (who === 'user' ? 'user' : 'bot'), text);
    chatLog.appendChild(m);
    chatLog.scrollTop = chatLog.scrollHeight;
  }

  function setActions(buttons) {
    if (!actions) return;
    clear(actions);
    buttons.forEach(function (b) {
      var btn = el('button', 'af-chip' + (b.kind ? ' ' + b.kind : ''), b.label);
      btn.type = 'button';
      btn.addEventListener('click', b.onClick);
      actions.appendChild(btn);
    });
  }

  function showCategories() {
    addMessage('궁금한 주제를 골라 주세요. 버튼을 누르면 바로 답변 드릴게요.', 'bot');
    setActions(FAQ.map(function (c) {
      return { label: c.label, onClick: function () { openCategory(c); } };
    }).concat([
      { label: '직접 문의하기', kind: 'primary', onClick: function () { goInquiry(); } }
    ]));
  }

  function openCategory(cat) {
    addMessage(cat.label, 'user');
    addMessage(cat.intro + '\n아래 질문을 눌러 보세요.', 'bot');
    setActions(cat.items.map(function (item) {
      return { label: item.q, onClick: function () { showAnswer(cat, item); } };
    }).concat([
      { label: '다른 주제 보기', kind: 'ghost', onClick: function () { showCategories(); } },
      { label: '직접 문의하기', kind: 'primary', onClick: function () { goInquiry(); } }
    ]));
  }

  function showAnswer(cat, item) {
    addMessage(item.q, 'user');
    addMessage(item.a, 'bot');
    setActions([
      { label: '이 주제 다른 질문', onClick: function () { openCategory(cat); } },
      { label: '다른 주제 보기', kind: 'ghost', onClick: function () { showCategories(); } },
      { label: '비공개 문의 남기기', kind: 'primary', onClick: function () { goInquiry(); } }
    ]);
  }

  function goInquiry() {
    addMessage('홈페이지 고객상담의 비공개 문의 게시판으로 이동할게요.\n아래 "비공개 문의 남기기"에 남겨 주시면 확인 후 답변드립니다.\n환불·중복 결제 요청은 이 게시판으로만 접수하고, 그 밖의 문의는 ' + SUPPORT_EMAIL + ' 로도 받아요.', 'bot');
    setActions([
      { label: '이메일로 문의', kind: 'ghost', onClick: function () { window.location.href = 'mailto:' + SUPPORT_EMAIL + '?subject=' + encodeURIComponent('[어시핏] 문의'); } },
      { label: '다른 주제 보기', kind: 'ghost', onClick: function () { showCategories(); } }
    ]);
    scrollToInquiry();
  }

  function buildChat(panel) {
    clear(panel);
    panel.hidden = false;
    var wrap = el('div', 'af-chat');
    var head = el('div', 'af-chat-head');
    head.appendChild(el('strong', null, '어시핏 상담 도우미'));
    var close = el('button', 'af-chat-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', '상담 창 닫기');
    close.addEventListener('click', function () { panel.hidden = true; });
    head.appendChild(close);
    var log = el('div', 'af-chat-log');
    log.setAttribute('role', 'log');
    log.setAttribute('aria-live', 'polite');
    var act = el('div', 'af-chat-actions');
    wrap.appendChild(head);
    wrap.appendChild(log);
    wrap.appendChild(act);
    panel.appendChild(wrap);
    chatLog = log;
    actions = act;
  }

  function bindChatbot() {
    var start = document.getElementById('chatbotStart');
    var panel = document.getElementById('chatbotPanel');
    if (!start || !panel) return;
    start.addEventListener('click', function (e) {
      e.preventDefault();
      if (!chatLog) {
        buildChat(panel);
        addMessage('안녕하세요, 어시핏 상담 도우미입니다. 원장님들이 자주 묻는 질문을 버튼으로 정리해 두었어요.', 'bot');
        greeted = true;
        showCategories();
      } else {
        panel.hidden = false;
        panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }, true);
  }

  /* ---------- 비공개 문의 전송 ---------- */
  function ensureEmailField(form) {
    if (form.querySelector('#inquiryEmail')) return form.querySelector('#inquiryEmail');
    var label = el('label');
    label.textContent = '답변받을 이메일 (선택)';
    var input = document.createElement('input');
    input.id = 'inquiryEmail';
    input.type = 'email';
    input.autocomplete = 'email';
    input.placeholder = '답변받을 이메일 주소';
    label.appendChild(input);
    var textarea = form.querySelector('textarea');
    if (textarea) {
      var wrap = textarea.parentNode;
      wrap.parentNode.insertBefore(label, wrap.nextSibling);
    } else {
      var btn = form.querySelector('button');
      form.insertBefore(label, btn || null);
    }
    return input;
  }

  function ensureHoneypot(form) {
    if (form.querySelector('.af-hp')) return;
    var hp = document.createElement('div');
    hp.className = 'af-hp';
    hp.setAttribute('aria-hidden', 'true');
    var input = document.createElement('input');
    input.type = 'text';
    input.name = 'website';
    input.tabIndex = -1;
    input.autocomplete = 'off';
    hp.appendChild(input);
    form.appendChild(hp);
  }

  function noteEl(form) {
    var note = form.querySelector('#inquiryNotice');
    if (!note) {
      note = el('small');
      note.id = 'inquiryNotice';
      form.appendChild(note);
    }
    note.classList.remove('error', 'ok');
    return note;
  }

  function setBusy(form, busy) {
    var buttons = form.querySelectorAll('button[type="submit"], button:not([type])');
    Array.prototype.forEach.call(buttons, function (b) {
      if (b.dataset.afBusyText == null) b.dataset.afBusyText = b.textContent;
      b.disabled = busy;
      b.textContent = busy ? '보내는 중…' : b.dataset.afBusyText;
    });
  }

  function submitInquiry(e) {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    var form = e && e.currentTarget ? e.currentTarget : document.getElementById('inquiryForm');
    if (!form) return false;
    var inputs = form.querySelectorAll('input');
    var titleEl = form.querySelector('#inquiryTitle') || (inputs[0] && inputs[0].type !== 'email' ? inputs[0] : null);
    var contentEl = form.querySelector('#inquiryContent') || form.querySelector('textarea');
    var emailEl = form.querySelector('#inquiryEmail');
    var hpEl = form.querySelector('.af-hp input');
    var note = noteEl(form);

    var title = titleEl ? String(titleEl.value || '').trim() : '';
    var content = contentEl ? String(contentEl.value || '').trim() : '';
    var email = emailEl ? String(emailEl.value || '').trim() : '';

    if (title.length < 2) { note.textContent = '문의 제목을 2자 이상 적어 주세요.'; note.classList.add('error'); if (titleEl) titleEl.focus(); return false; }
    if (content.length < 5) { note.textContent = '문의 내용을 5자 이상 적어 주세요.'; note.classList.add('error'); if (contentEl) contentEl.focus(); return false; }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { note.textContent = '이메일 주소 형식을 확인해 주세요.'; note.classList.add('error'); if (emailEl) emailEl.focus(); return false; }

    setBusy(form, true);
    note.textContent = '문의를 보내는 중입니다…';

    var payload = {
      title: title,
      content: content,
      email: email,
      website: hpEl ? String(hpEl.value || '') : '',
      page: location.href
    };

    fetch(SUBMIT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (body) {
        if (!res.ok || !body || body.ok !== true) {
          var msg = (body && body.error) ? String(body.error) : ('문의를 저장하지 못했습니다. (' + res.status + ')');
          throw new Error(msg);
        }
        return body;
      });
    }).then(function () {
      note.textContent = '문의가 접수되었습니다. 확인 후 ' + (email ? email : '남겨 주신 연락처') + '로 답변드리겠습니다.';
      note.classList.add('ok');
      if (titleEl) titleEl.value = '';
      if (contentEl) contentEl.value = '';
      if (emailEl) emailEl.value = '';
      if (chatLog) addMessage('문의가 접수됐어요. 확인 후 답변드릴게요.', 'bot');
    }).catch(function (err) {
      note.textContent = '지금은 문의 게시판 접수가 잠시 안 됩니다. 화면을 캡처해 두셨다가 잠시 후 다시 남겨 주세요. 게시판이 계속 열리지 않으면 ' + SUPPORT_EMAIL + ' 로 게시판 오류를 알려 주세요.';
      note.classList.add('error');
      if (window.console) console.warn('[assifit-support] inquiry failed:', err && err.message);
    }).then(function () {
      setBusy(form, false);
    });

    return false;
  }

  function bindInquiry() {
    var form = document.getElementById('inquiryForm');
    if (!form) return;
    form.noValidate = true;                 /* 브라우저 기본 검증 대신 한국어 안내를 씁니다 */
    ensureEmailField(form);
    ensureHoneypot(form);
    form.onsubmit = submitInquiry;          /* 기존 인라인 onsubmit 덮어쓰기 */
    form.removeAttribute('onsubmit');
  }

  function init() {
    injectCss();
    enhanceFaq();
    bindChatbot();
    bindInquiry();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.AssifitSupport = { faq: FAQ, submitInquiry: submitInquiry, reload: init };
})();
