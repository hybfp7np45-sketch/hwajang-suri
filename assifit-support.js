/*!
 * assifit-support.js — 어시핏 고객상담 (버튼형 FAQ 챗봇 + 비공개 문의 전송)
 * 사용: 페이지 </body> 앞에
 *   <script src="https://hybfp7np45-sketch.github.io/hwajang-suri/assifit-support.js?v=support7" defer></script>
 * 서버비 0원: AI 호출 없이 정해진 답변만 보여 주고, 없는 질문은 비공개 문의/이메일로 연결합니다.
 */
(function () {
  'use strict';

  var SUBMIT_URL = 'https://asia-northeast3-makeupsuri-auth-test-16e83.cloudfunctions.net/submitAssifitInquiry';
  var SUPPORT_EMAIL = 'makeupsuri0308@gmail.com';

  var FAQ = [
    {
      id: 'pay',
      label: '이용권·선물코드',
      intro: '이용권과 선물코드에 대해 자주 묻는 질문이에요.',
      items: [
        {
          q: '이용권 가격과 구매 방법이 궁금해요',
          a: '어시핏 베이직은 한 번 결제하고 계속 쓰는 일회성 이용권이에요. 정가 250,000원이고, 오픈 1개월 한정 특가로 110,000원에 판매하고 있어요. 초대코드를 입력하면 추가 10% 할인되어 99,000원에 구매할 수 있어요.\n홈페이지 "이용권" 칸의 "어시핏 베이직 구매하기" 버튼이나 앱 로그인 화면에서 바로 카드 결제할 수 있고, 결제가 끝나면 같은 계정으로 2대까지 쓸 수 있어요.\n월 구독은 스탠다드(월 4,900원)를 바로 이용할 수 있고, 프리미엄(월 9,900원)과 맥스(월 19,900원)는 사진 서버 저장 기능을 준비한 뒤 오픈 예정이에요.'
        },
        {
          q: '선물코드는 어디에 등록하나요?',
          a: '회원가입(이메일 또는 구글 로그인)을 하면 결제 화면 대신 선물코드 입력란이 나와요. 받으신 코드를 그곳에 한 번만 등록하면 이용권이 그 계정에 귀속됩니다.\n이후에는 다른 기기에서도 코드 입력 없이 가입한 이메일(또는 구글 계정)로 로그인만 하면 그대로 이어져요.'
        },
        {
          q: '프리미엄(월 구독)은 베이직과 무엇이 다른가요?',
          a: '베이직은 눈썹·입술 시뮬레이션과 동의서·기록지, 그리고 내 팔레트·문서 조합·눈썹/입술 설정의 두 기기 동기화까지 쓰는 일회성 이용권이에요.\n스탠다드(월 4,900원)는 베이직 기능에 내 예약과 설정 서랍(고객·예약·회원권·문자·매출)이 더해지며 지금 바로 이용할 수 있어요. 사진은 기기에만 저장돼요.\n프리미엄(월 9,900원)은 스탠다드에 사진 서버 저장 10GB, 맥스(월 19,900원)는 30GB가 더해지며, 두 등급 모두 사진 서버 저장 기능을 준비한 뒤 오픈 예정이에요.'
        },
        {
          q: '초대코드는 어떻게 사용하고 적립은 얼마인가요?',
          a: '구매 화면에서 초대코드를 입력하면 베이직 오픈 1개월 특가 110,000원에서 추가 10% 할인된 99,000원에 구매할 수 있어요.\n초대한 원장님께는 결제 금액의 5%가 적립되고(99,000원 결제 시 4,950원), 오픈 1개월 특가 기간에도 동일하게 적립돼요. VIP 원장님께는 결제 금액의 15%가 현금으로 정산돼요.\n내 초대코드는 로그인 후 헤더의 "초대" 버튼에서 확인할 수 있어요.'
        }
      ]
    },
    {
      id: 'device',
      label: '기기 2대·로그인',
      intro: '기기 등록과 로그인, 사진 저장에 대해 자주 묻는 질문이에요.',
      items: [
        {
          q: '베이직도 두 기기에서 같은 자료가 보이나요?',
          a: '베이직은 구매 코드(또는 가입 계정) 하나로 최대 2대 기기(예: 휴대폰+아이패드)까지 등록돼요.\n두 기기에서 함께 보이는 것은 내 팔레트, 동의서 양식·문서 조합, 눈썹·입술 설정이에요. 고객·예약·동의서·기록지는 서버로 올리지 않고 각 기기에 저장되고, 사진과 기록지 PDF도 저장한 기기에 남아요.\n고객·예약·기록지의 서버 동기화와 사진 서버 저장은 프리미엄(10GB)·맥스(30GB)에서 오픈 예정이에요.'
        },
        {
          q: '사진도 서버에 저장되나요?',
          a: '아니요. 사진은 서버로 올리지 않고 각 기기에만 저장돼요. 그래서 다른 기기로 사진을 옮길 때는 그 기기의 사진 앱이나 아이클라우드 같은 기기 연동을 써 주세요.\n서버 사진 저장은 프리미엄(10GB)·맥스(30GB)에서 준비한 뒤 오픈할 예정이에요.'
        },
        {
          q: '기기를 바꾸고 싶어요.',
          a: '기기는 계정 기준으로 2대까지 등록돼요. 새 기기에서 같은 이메일(또는 구글 계정)로 로그인해 보시고, 그래도 기존 기기 자리가 남아 있어 등록이 안 되면 비공개 문의로 지금 쓰는 기기와 새 기기를 알려 주세요. 확인해서 교체해 드려요.'
        },
        {
          q: '로그인이 안 돼요.',
          a: '이메일 주소와 비밀번호를 확인한 뒤 "비밀번호 재설정"을 한 번 해 보세요. 가입 인증 메일을 아직 누르지 않았다면 메일함에서 인증을 먼저 완료해 주시고, 그래도 안 되면 기기 종류와 화면 캡처, 계정 이메일을 비공개 문의로 보내 주세요.'
        }
      ]
    },
    {
      id: 'brow',
      label: '눈썹 시뮬레이션',
      intro: '눈썹 모양과 기법에 대해 자주 묻는 질문이에요.',
      items: [
        {
          q: '눈썹은 어떤 모양으로 비교할 수 있나요?',
          a: '기본으로 각진아치·아치형·일자형·기본형·세미아치 다섯 가지 모양을 준비해 두었어요. 손님 사진에 하나씩 얹어 보면서 얼굴형에 맞는 모양을 고르고, 왼쪽·오른쪽을 따로 골라 볼 수도 있어요.\n모양을 고른 뒤 영역 조정으로 위치와 두께를 다듬을 수 있어요.'
        },
        {
          q: '리얼브로우(엠보)·헤어스트록·섀도우는 어떻게 다른가요?',
          a: '리얼브로우(엠보)와 헤어스트록은 둘 다 한 올 한 올 결을 그리는 기법이에요. 엠보는 손으로 한 올씩 그리는 결, 헤어스트록은 머신으로 한 올씩 찍어 넣는 결이에요.\n섀도우는 결이 아니라 면으로 음영을 넣는 기법이고요. 콤보기법은 이 두 기법을 겹치거나 앞뒤로 섞어서 표현하는 방식이에요.'
        },
        {
          q: '기존 눈썹을 살리면서 비교할 수 있나요?',
          a: '네. "기존 눈썹 분리"를 켜면 손님의 남은 눈썹을 살린 채 그 아래에 기법을 얹어 볼 수 있어요. 실제 시술과 가장 가까운 상태로 확인할 수 있고, 영역 조정으로 위치·두께·비율을 맞출 수 있어요.'
        },
        {
          q: '평소 쓰는 눈썹 디자인을 저장해 둘 수 있나요?',
          a: '네. 자주 시술하는 눈썹 모양을 PNG로 저장해 두고 "+ 내 눈썹"으로 불러와 손님 사진에 바로 얹어 볼 수 있어요. 색과 진하기, 레이어도 그 자리에서 조절할 수 있어요.'
        }
      ]
    },
    {
      id: 'lip',
      label: '입술·조색',
      intro: '입술 시뮬레이션과 조색에 대해 자주 묻는 질문이에요.',
      items: [
        {
          q: '입술은 어떤 순서로 하나요?',
          a: '톤업 → 베이스 → 포인트 순서로 단계마다 컬러를 올리고 진하기를 조절해요. 단계별로 다른 컬러를 얹어 겹쳐 볼 수 있고, 진하기는 0~100%로 바꿔 가며 비교할 수 있어요.'
        },
        {
          q: '내 파레트는 무엇인가요?',
          a: '내가 실제로 쓰는 브랜드와 색소만 담아 두는 나만의 팔레트예요. 펄마(Perma Blend)·티나 데이비스·이븐플로·럭스 같은 브랜드에서 고르거나 스포이드로 직접 색을 찍어 추가할 수 있고, 필요할 때 하나씩 더 담으면 돼요.'
        },
        {
          q: '최애 조색법을 저장할 수 있나요?',
          a: '네. 블랜딩 화면에서 컬러를 2~4개 골라 방울 수를 맞춘 뒤 “내 팔레트에 조색 저장”을 누르면, 완성된 색과 배합 내역(예: Tres Pink 2방울 + Mauve 1방울)이 내 팔레트에 조색으로 저장돼요. 이름을 비우면 조색 1, 조색 2처럼 자동으로 붙고, 저장한 조색을 팔레트에서 누르면 일반 색소처럼 바로 입술에 올려 볼 수 있어요.'
        },
        {
          q: '구역별·단계별로 다르게 올려 볼 수 있나요?',
          a: '네. 입술 안쪽과 바깥쪽처럼 구역을 나눠 다른 컬러를 올려 보거나, 단계별로 다른 컬러를 얹어 비교할 수 있어요. 영역 조정으로 경계를 다듬고 필요한 부분만 지우거나 직접 지정할 수도 있어요.'
        }
      ]
    },
    {
      id: 'chart',
      label: '기록지·동의서',
      intro: '기록지와 동의서에 대해 자주 묻는 질문이에요.',
      items: [
        {
          q: '상담에서 고른 내용이 기록지에 남나요?',
          a: '네. 시술 전 상담 시뮬레이션에서 최종으로 고른 모양·기법·색상 이력이 상담 기록지(chart)에 자동으로 정리돼요. 기록지는 PDF로 인쇄해 보관할 수 있어요.'
        },
        {
          q: '동의서는 어떻게 작성하나요?',
          a: '시술 전에 앱에서 동의서를 작성하고 서명해 두면 그 기기에 보관돼요. 동의서 양식과 문서 조합은 2대 기기에서 함께 보이지만, 작성·서명한 동의서와 기록지는 서버로 올라가지 않아 작성한 기기에 그대로 남아요.\n다른 기기에서 같은 기록까지 보는 서버 동기화는 프리미엄·맥스에서 오픈 예정이에요.'
        }
      ]
    },
    {
      id: 'refund',
      label: '환불·중복결제',
      intro: '환불과 중복 결제에 대해 자주 묻는 질문이에요.',
      items: [
        {
          q: '환불은 어떻게 되나요?',
          a: '이용권을 쓰기 전(활성화 전)에는 환불을 요청할 수 있어요. 앱에서 유료 기능을 쓰기 시작하면 디지털 콘텐츠 제공이 시작된 것으로 보아 환불이 제한될 수 있습니다. 서비스 오류로 정상 이용이 안 되면 오류 화면·발생 시각·계정 이메일을 비공개 문의에 남겨 주시면 복구·이용기간 보정·환불로 처리해 드려요.\n환불 요청은 홈페이지 고객상담의 비공개 문의 게시판(비공개 문의 남기기)으로만 접수해요. 전화나 이메일로는 접수하지 않습니다.'
        },
        {
          q: '중복 결제했어요.',
          a: '홈페이지 고객상담의 비공개 문의 게시판(비공개 문의 남기기)에 결제자명·계정 이메일·결제일·주문번호·결제수단을 남겨 주세요. 중복 결제가 확인되면 중복분을 취소하거나 환불해 드려요. 실제 반영 시점은 카드사·결제대행사에 따라 달라질 수 있어요.\n중복 결제 문의도 이 게시판으로만 접수해요. 전화나 이메일로는 받지 않습니다.'
        }
      ]
    }
  ];

  /* ---------- 게시판 분류 5종 (운영자 콘솔 필터와 같은 키) ---------- */
  var CATEGORIES = [
    { key: 'account', ko: '로그인 · 결제 · 이용권', en: 'Login · payment · pass', ja: 'ログイン・決済・利用券', zh: '登录 · 支付 · 使用券' },
    { key: 'usage', ko: '사용법 · 기능 질문', en: 'How to use · features', ja: '使い方・機能の質問', zh: '使用方法 · 功能提问' },
    { key: 'bug', ko: '오류 · 버그 신고', en: 'Error · bug report', ja: 'エラー・バグ報告', zh: '错误 · Bug 报告' },
    { key: 'feature', ko: '기능 요청 · 개선', en: 'Feature request · idea', ja: '機能リクエスト・改善', zh: '功能请求 · 改进' },
    { key: 'etc', ko: '제휴 · 광고 · 기타', en: 'Partnership · ads · other', ja: '提携・広告・その他', zh: '合作 · 广告 · 其他' }
  ];
  var CAT_TEXT = {
    ko: { label: '문의 분류', placeholder: '분류를 골라 주세요' },
    en: { label: 'Category', placeholder: 'Choose a category' },
    ja: { label: 'お問い合わせ種別', placeholder: '種別を選んでください' },
    zh: { label: '咨询类别', placeholder: '请选择类别' }
  };

  /* ---------- 작은 도우미 ---------- */
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  function clear(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }

  /* '으로/로' 조사: 이메일(.com·.kr 등)은 받침 있는 소리로 읽히므로 '으로'를 붙입니다 */
  function roParticle(word) {
    var s = String(word || '').trim();
    if (!s) return '로';
    var ch = s.charAt(s.length - 1);
    var code = ch.charCodeAt(0);
    if (code >= 0xAC00 && code <= 0xD7A3) return ((code - 0xAC00) % 28) ? '으로' : '로';
    return '으로';
  }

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
    '.support-inquiry #inquiryCategory{display:block;width:100%;box-sizing:border-box;margin-top:7px;border:1px solid #d5e5ec;border-radius:10px;padding:12px;font:inherit;font-size:14px;color:#31586c;background:#fff}',
    '.support-inquiry #inquiryCategory:focus{outline:none;border-color:#328fb9;box-shadow:0 0 0 3px rgba(50,143,185,.14)}',
    '.af-hp{position:absolute!important;left:-9999px!important;width:1px;height:1px;overflow:hidden}'
  ].join('\n');

  function injectCss() {
    if (document.getElementById('af-support-style')) return;
    var style = el('style');
    style.id = 'af-support-style';
    style.textContent = css;
    document.head.appendChild(style);
  }

  /* ---------- Q&A 보강 (기존 페이지의 Q&A 아래에 실제 기능 기준 항목 추가) ---------- */
  var EXTRA_FAQ = [
    {
      q: '선물코드는 어디에 등록하나요?',
      a: '회원가입(이메일 또는 구글 로그인)을 하면 결제 화면 대신 선물코드 입력란이 나옵니다. 받으신 코드를 그곳에 한 번만 등록하면 이용권이 그 계정에 귀속돼요. 이후에는 다른 기기에서도 코드 입력 없이 가입한 이메일(또는 구글 계정)로 로그인만 하면 그대로 이어집니다.'
    },
    {
      q: '베이직 이용권도 두 기기에서 같은 자료가 보이나요?',
      a: '베이직은 구매 코드(또는 가입 계정) 하나로 최대 2대 기기(예: 휴대폰+아이패드)까지 등록됩니다. 두 기기에서 함께 보이는 것은 내 팔레트, 동의서 양식·문서 조합, 눈썹·입술 설정이에요. 고객·예약·동의서·기록지는 서버로 올리지 않고 각 기기에 저장되고, 사진과 기록지 PDF도 저장한 기기에 남습니다. 고객·예약·기록지의 서버 동기화와 사진 서버 저장은 프리미엄(10GB)·맥스(30GB)에서 오픈 예정이에요.'
    },
    {
      q: '사진도 서버에 저장되나요?',
      a: '아니요. 사진은 서버로 올리지 않고 각 기기에만 저장됩니다. 다른 기기로 사진을 옮길 때는 그 기기의 사진 앱이나 아이클라우드 같은 기기 연동을 써 주세요. 서버 사진 저장은 프리미엄(10GB)·맥스(30GB)에서 준비한 뒤 오픈할 예정입니다.'
    },
    {
      q: '기기를 바꾸고 싶어요.',
      a: '기기는 계정 기준으로 2대까지 등록됩니다. 새 기기에서 같은 이메일(또는 구글 계정)로 로그인해 보시고, 그래도 기존 기기 자리가 남아 있어 등록이 안 되면 비공개 문의로 지금 쓰는 기기와 새 기기를 알려 주세요. 확인해서 교체해 드립니다.'
    },
    {
      q: '월 구독(스탠다드·프리미엄·맥스)은 베이직과 무엇이 다른가요?',
      a: '베이직은 눈썹·입술 시뮬레이션과 동의서·기록지, 그리고 내 팔레트·문서 조합·눈썹/입술 설정의 두 기기 동기화까지 쓰는 일회성 이용권입니다. 스탠다드(월 4,900원)는 베이직 기능에 내 예약과 설정 서랍(고객·예약·회원권·문자·매출)이 더해지며 지금 바로 이용할 수 있어요. 사진은 기기에만 저장됩니다. 프리미엄(월 9,900원)은 스탠다드에 사진 서버 저장 10GB, 맥스(월 19,900원)는 30GB가 더해지며, 두 등급 모두 사진 서버 저장 기능을 준비한 뒤 오픈 예정입니다.'
    },
    {
      q: '초대코드는 어떻게 사용하고 적립은 얼마인가요?',
      a: '구매 화면에서 초대코드를 입력하면 베이직 오픈 1개월 특가 110,000원에서 추가 10% 할인된 99,000원에 구매할 수 있습니다. 초대한 원장님께는 결제 금액의 5%가 적립되고(99,000원 결제 시 4,950원), 오픈 1개월 특가 기간에도 동일하게 적립됩니다. VIP 원장님께는 결제 금액의 15%가 현금으로 정산돼요. 내 초대코드는 로그인 후 헤더의 "초대" 버튼에서 확인할 수 있습니다.'
    },
    {
      q: '눈썹은 어떤 모양으로 비교할 수 있나요?',
      a: '기본으로 각진아치·아치형·일자형·기본형·세미아치 다섯 가지 모양을 준비해 두었습니다. 손님 사진에 하나씩 얹어 보면서 얼굴형에 맞는 모양을 고르고, 왼쪽·오른쪽을 따로 골라 볼 수도 있어요. 모양을 고른 뒤 영역 조정으로 위치와 두께를 다듬을 수 있습니다.'
    },
    {
      q: '리얼브로우(엠보)·헤어스트록·섀도우는 어떻게 다른가요?',
      a: '리얼브로우(엠보)와 헤어스트록은 둘 다 한 올 한 올 결을 그리는 기법입니다. 엠보는 손으로 한 올씩 그리는 결, 헤어스트록은 머신으로 한 올씩 찍어 넣는 결이에요. 섀도우는 결이 아니라 면으로 음영을 넣는 기법이고, 콤보기법은 이 두 기법을 겹치거나 앞뒤로 섞어 표현하는 방식입니다.'
    },
    {
      q: '기존 눈썹을 살리면서 비교할 수 있나요?',
      a: '네. "기존 눈썹 분리"를 켜면 손님의 남은 눈썹을 살린 채 그 아래에 기법을 얹어 볼 수 있습니다. 실제 시술과 가장 가까운 상태로 확인할 수 있고, 영역 조정으로 위치·두께·비율을 맞출 수 있어요.'
    },
    {
      q: '입술 내 파레트와 최애 조색법은 무엇인가요?',
      a: '내 파레트는 내가 실제로 쓰는 브랜드와 색소만 담아 두는 나만의 팔레트입니다(펄마·티나 데이비스·이븐플로·럭스 등). 블랜딩 화면에서 컬러를 2~4개 골라 방울 수를 맞춘 뒤 “내 팔레트에 조색 저장”을 누르면 완성된 색과 배합 내역이 조색으로 저장돼요(예: Tres Pink 2방울 + Mauve 1방울). 저장한 조색은 팔레트에서 바로 눌러 쓸 수 있고, 배합 내역도 색상 칸 아래에 함께 보입니다. 입술 안쪽·바깥쪽처럼 구역을 나눠 다른 컬러를 올리거나, 톤업·베이스·포인트 단계별로 다른 컬러를 얹어 비교할 수도 있습니다.'
    },
    {
      q: '상담에서 고른 내용이 기록지에 자동으로 정리되나요?',
      a: '네. 시술 전 상담 시뮬레이션에서 최종으로 고른 모양·기법·색상 이력이 상담 기록지(chart)에 자동으로 정리됩니다. 기록지는 PDF로 인쇄해 보관할 수 있고, 동의서도 앱에서 작성·서명해 함께 보관돼요.'
    },
    {
      q: '이용권과 환불은 어떻게 되나요?',
      a: '어시핏 베이직은 한 번 구매하고 계속 쓰는 일회성 이용권입니다(정가 250,000원, 오픈 1개월 한정 특가 110,000원, 초대코드 적용 시 99,000원). 월 구독은 스탠다드(월 4,900원)를 바로 이용할 수 있고, 프리미엄(월 9,900원)·맥스(월 19,900원)는 사진 서버 저장 기능을 준비한 뒤 오픈 예정입니다. 이용권을 쓰기 전(활성화 전)에는 환불을 요청할 수 있고, 유료 기능 이용을 시작하면 디지털 콘텐츠 제공이 개시된 것으로 보아 환불이 제한될 수 있습니다. 서비스 오류로 정상 이용이 어려우면 오류 화면과 계정 이메일을 남겨 주시면 복구·이용기간 보정·환불로 처리해 드립니다. 환불 요청은 홈페이지 고객상담의 비공개 문의 게시판(비공개 문의 남기기)으로만 접수합니다. 전화나 이메일로는 접수하지 않아요.'
    },
    {
      q: '중복 결제했어요.',
      a: '홈페이지 고객상담의 비공개 문의 게시판(비공개 문의 남기기)에 결제자명·계정 이메일·결제일·주문번호·결제수단을 남겨 주세요. 중복 결제가 확인되면 중복분을 취소하거나 환불해 드립니다. 실제 반영 시점은 카드사·결제대행사에 따라 달라질 수 있어요. 중복 결제 문의도 이 게시판으로만 접수합니다. 전화나 이메일로는 받지 않아요.'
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
    addMessage('홈페이지 고객상담의 비공개 문의 게시판으로 이동할게요.\n아래 "비공개 문의 남기기"에 남겨 주시면 확인 후 답변드립니다.\n환불·중복 결제 요청은 이 게시판으로만 접수하고, 그 밖의 문의는 ' + SUPPORT_EMAIL + '으로도 받아요.', 'bot');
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
  function currentLang() {
    var lang = '';
    try { lang = String(document.documentElement.lang || '').toLowerCase(); } catch (e) {}
    if (!lang) { try { lang = String(localStorage.getItem('assifit-language') || '').toLowerCase(); } catch (e) {} }
    lang = lang.slice(0, 2);
    return CAT_TEXT[lang] ? lang : 'ko';
  }

  function ensureCategoryField(form) {
    var exist = form.querySelector('#inquiryCategory');
    if (exist) return exist;
    var label = el('label');
    label.id = 'afCategoryLabel';
    label.setAttribute('for', 'inquiryCategory');
    label.appendChild(document.createTextNode('문의 분류'));
    var select = document.createElement('select');
    select.id = 'inquiryCategory';
    select.name = 'category';
    label.appendChild(select);
    if (form.firstChild) form.insertBefore(label, form.firstChild);
    else form.appendChild(label);
    return select;
  }

  function applyCategoryLabels() {
    var select = document.getElementById('inquiryCategory');
    if (!select) return;
    var lang = currentLang();
    var text = CAT_TEXT[lang] || CAT_TEXT.ko;
    var label = document.getElementById('afCategoryLabel');
    if (label) {
      while (label.firstChild && label.firstChild.nodeType === 3) label.removeChild(label.firstChild);
      label.insertBefore(document.createTextNode(text.label), select);
    }
    var keep = select.value;
    clear(select);
    var head = el('option', null, text.placeholder);
    head.value = '';
    select.appendChild(head);
    CATEGORIES.forEach(function (c) {
      var opt = el('option', null, c[lang] || c.ko);
      opt.value = c.key;
      select.appendChild(opt);
    });
    select.value = keep && CATEGORIES.some(function (c) { return c.key === keep; }) ? keep : '';
  }

  function watchLanguage() {
    if (window.__afCategoryLangWatched) return;
    window.__afCategoryLangWatched = true;
    document.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-lang]') : null;
      if (btn) setTimeout(applyCategoryLabels, 40);
    }, true);
    try {
      new MutationObserver(applyCategoryLabels).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    } catch (e) {}
  }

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
    var categoryEl = form.querySelector('#inquiryCategory');
    var hpEl = form.querySelector('.af-hp input');
    var note = noteEl(form);

    var title = titleEl ? String(titleEl.value || '').trim() : '';
    var content = contentEl ? String(contentEl.value || '').trim() : '';
    var email = emailEl ? String(emailEl.value || '').trim() : '';
    var category = categoryEl ? String(categoryEl.value || '').trim() : '';

    if (title.length < 2) { note.textContent = '문의 제목을 2자 이상 적어 주세요.'; note.classList.add('error'); if (titleEl) titleEl.focus(); return false; }
    if (content.length < 5) { note.textContent = '문의 내용을 5자 이상 적어 주세요.'; note.classList.add('error'); if (contentEl) contentEl.focus(); return false; }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { note.textContent = '이메일 주소 형식을 확인해 주세요.'; note.classList.add('error'); if (emailEl) emailEl.focus(); return false; }
    if (categoryEl && !category) { note.textContent = '문의 분류를 골라 주세요. (로그인·결제, 사용법, 오류, 기능 요청, 제휴 등)'; note.classList.add('error'); categoryEl.focus(); return false; }

    setBusy(form, true);
    note.textContent = '문의를 보내는 중입니다…';

    var payload = {
      title: title,
      content: content,
      email: email,
      category: category || 'etc',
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
      var target = email || '남겨 주신 연락처';
      note.textContent = '문의가 접수되었습니다. 확인 후 ' + target + roParticle(target) + ' 답변드리겠습니다.';
      note.classList.add('ok');
      if (titleEl) titleEl.value = '';
      if (contentEl) contentEl.value = '';
      if (emailEl) emailEl.value = '';
      if (categoryEl) categoryEl.value = '';
      if (chatLog) addMessage('문의가 접수됐어요. 확인 후 답변드릴게요.', 'bot');
    }).catch(function (err) {
      note.textContent = '지금은 문의 게시판 접수가 잠시 안 됩니다. 화면을 캡처해 두셨다가 잠시 후 다시 남겨 주세요. 게시판이 계속 열리지 않으면 ' + SUPPORT_EMAIL + '으로 게시판 오류를 알려 주세요.';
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
    ensureCategoryField(form);
    applyCategoryLabels();
    watchLanguage();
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

  window.AssifitSupport = { faq: FAQ, extraFaq: EXTRA_FAQ, categories: CATEGORIES, submitInquiry: submitInquiry, reload: init };
})();
