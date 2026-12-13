/* 어시핏 홈 첫 로그인 온보딩 — 3장 슬라이드(언어·테마 / 홈 기능 / 내 예약)
 * B1-1(라이트) / dark-1(다크) 에서만 동작합니다.
 * 회원가입·결제 후 첫 로그인(이용권 확인 완료) 때 딱 1번 자동으로 뜨고,
 * 계정 UID 별 localStorage 키에 완료·건너뛰기를 저장해 다음부터는 뜨지 않습니다.
 * 화면 맨 아래 하단 바의 [도움말] 을 누르면 언제든 다시 볼 수 있습니다.
 */
(function () {
  'use strict';

  var path = location.pathname;
  var m = path.match(/\/(B1-1|dark-1)\/(index\.html)?$/);
  if (!m) return;
  var theme = m[1] === 'dark-1' ? 'dark' : 'light';

  var KEY_DONE = 'assifit.onboarding.v1.';
  var KEY_PENDING = 'assifit.onboarding.pending.';
  var KEY_LANG = 'assifit_lang';
  var KEY_THEME = 'assifit_theme';
  var LANGS = [['ko', '한국어'], ['en', 'English'], ['ja', '日本語'], ['zh', '中文']];

  var TEXT = {
    ko: {
      step: '1 / 3',
      s1t: '언어와 화면 테마를 골라 주세요',
      s1d: '고르는 즉시 화면에 적용돼요. 화면 맨 아래에서 언제든 다시 바꿀 수 있어요.',
      langLabel: '언어',
      themeLabel: '화면 테마',
      light: '라이트',
      dark: '다크',
      s2t: '어시핏 홈에서 바로 시작해요',
      s2d: '눈썹·입술·동의서를 홈에서 한 번에 열 수 있어요.',
      browT: '눈썹 시뮬레이션',
      browD: '사진 위에 기법과 모양을 그려 보고 비교해요.',
      lipT: '입술 컬러',
      lipD: '톤업·베이스·포인트 색을 조색해 봐요.',
      comboT: '동의서 조합',
      comboD: '시술에 쓰는 동의서를 묶어 두고 바로 꺼내 써요.',
      s3t: '내 예약은 여기서 확인해요',
      s3d: '오늘·내일 예약과 고객·매출을 한 화면에서 봐요.',
      fakeTime: '오후 2:00',
      fakeName: '김수리 · 눈썹 헤어스트록',
      note: '※ 예약하기 기능은 스탠다드 등급부터 사용할 수 있어요.',
      s3x: '예약 · 고객 · 회원권 · 매출은 설정 서랍에서 한 번에 봐요.',
      prev: '이전',
      next: '다음',
      start: '시작하기',
      skip: '건너뛰기',
      help: '도움말',
      dlg: '어시핏 시작 안내'
    },
    en: {
      step: '1 / 3',
      s1t: 'Choose your language and screen theme',
      s1d: 'Changes apply right away. You can switch again at the bottom of the screen.',
      langLabel: 'Language',
      themeLabel: 'Screen theme',
      light: 'Light',
      dark: 'Dark',
      s2t: 'Start right from the ASSIFIT home',
      s2d: 'Open brows, lips, and consent forms together from the home screen.',
      browT: 'Brow simulation',
      browD: 'Draw techniques and shapes over a photo and compare.',
      lipT: 'Lip color',
      lipD: 'Mix tone-up, base, and point colors.',
      comboT: 'Consent form sets',
      comboD: 'Bundle the forms you use for each treatment and open them at once.',
      s3t: 'Check your bookings here',
      s3d: "See today's and tomorrow's bookings, customers, and sales in one place.",
      fakeTime: '2:00 PM',
      fakeName: 'Kim Suri · Brow hair stroke',
      note: '※ Booking is available from the Standard plan.',
      s3x: 'Bookings, customers, passes, and sales are all in the settings drawer.',
      prev: 'Back',
      next: 'Next',
      start: 'Get started',
      skip: 'Skip',
      help: 'Help',
      dlg: 'Getting started with ASSIFIT'
    },
    ja: {
      step: '1 / 3',
      s1t: '言語と画面テーマを選んでください',
      s1d: '選ぶとすぐに反映されます。画面下からいつでも変更できます。',
      langLabel: '言語',
      themeLabel: '画面テーマ',
      light: 'ライト',
      dark: 'ダーク',
      s2t: 'ASSIFITホームからすぐ使えます',
      s2d: '眉・リップ・同意書をホームからまとめて開けます。',
      browT: '眉シミュレーション',
      browD: '写真の上に技法や形を描いて見比べます。',
      lipT: 'リップカラー',
      lipD: 'トーンアップ・ベース・ポイントの色を調色します。',
      comboT: '同意書の組み合わせ',
      comboD: '施術で使う同意書をまとめて、すぐに開けます。',
      s3t: '予約はここで確認できます',
      s3d: '今日・明日の予約とお客様・売上を1画面で確認できます。',
      fakeTime: '午後2:00',
      fakeName: 'キム・スリ · 眉ヘアストローク',
      note: '※ 予約機能はスタンダードプランからご利用いただけます。',
      s3x: '予約・お客様・回数券・売上は設定ドロワーでまとめて確認できます。',
      prev: '前へ',
      next: '次へ',
      start: 'はじめる',
      skip: 'スキップ',
      help: 'ヘルプ',
      dlg: 'ASSIFIT はじめかた'
    },
    zh: {
      step: '1 / 3',
      s1t: '请选择语言和屏幕主题',
      s1d: '选择后立即生效，之后可在屏幕底部随时更改。',
      langLabel: '语言',
      themeLabel: '屏幕主题',
      light: '浅色',
      dark: '深色',
      s2t: '在 ASSIFIT 首页即可开始',
      s2d: '眉部、唇部、同意书都能在首页一次打开。',
      browT: '眉形模拟',
      browD: '在照片上绘制手法和形状并进行对比。',
      lipT: '唇色',
      lipD: '调配提亮、底色和点缀色。',
      comboT: '同意书组合',
      comboD: '把项目要用的同意书打包，随时打开。',
      s3t: '在这里查看我的预约',
      s3d: '今天、明天的预约和客户、营业额在一个页面查看。',
      fakeTime: '下午 2:00',
      fakeName: '金秀里 · 眉部线条',
      note: '※ 预约功能从标准版（Standard）起可以使用。',
      s3x: '预约、客户、会员卡、营业额都能在设置抽屉里一起查看。',
      prev: '上一步',
      next: '下一步',
      start: '开始使用',
      skip: '跳过',
      help: '帮助',
      dlg: 'ASSIFIT 开始使用指南'
    }
  };

  function readLang() {
    try {
      var v = String(localStorage.getItem(KEY_LANG) || 'ko').toLowerCase();
      if (['ko', 'en', 'ja', 'zh'].indexOf(v) >= 0) return v;
    } catch (e) {}
    return 'ko';
  }
  var lang = readLang();
  function T() { return TEXT[lang] || TEXT.ko; }

  var CSS = [
    '#asfOnboarding{position:fixed;inset:0;z-index:135000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(28,48,62,.46);-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px);font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:#263746}',
    '#asfOnboarding[hidden]{display:none!important}',
    '#asfOnboarding *{box-sizing:border-box}',
    '#asfOnboarding .ob-card:focus,#asfOnboarding .ob-card:focus-visible{outline:none}',
    '#asfOnboarding .ob-card{position:relative;width:min(94vw,410px);max-height:92dvh;display:flex;flex-direction:column;background:#fff;border:1px solid #e7eef2;border-radius:24px;box-shadow:0 24px 70px rgba(24,52,71,.28);overflow:hidden;animation:obIn .22s ease-out}',
    '@keyframes obIn{from{opacity:0;transform:translateY(10px) scale(.985)}to{opacity:1;transform:none}}',
    '#asfOnboarding .ob-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 16px 0}',
    '#asfOnboarding .ob-step{font-size:11.5px;font-weight:700;letter-spacing:.4px;color:#8aa0ae}',
    '#asfOnboarding .ob-skip{border:0;background:transparent;color:#7d949f;font:600 12.5px/1 inherit;padding:8px 6px;border-radius:999px;cursor:pointer}',
    '#asfOnboarding .ob-skip:active{background:#eef5f8}',
    '#asfOnboarding .ob-viewport{overflow:hidden;flex:1 1 auto;transition:height .26s cubic-bezier(.22,.61,.36,1)}',
    '#asfOnboarding .ob-track{display:flex;align-items:flex-start;width:300%;transition:transform .26s cubic-bezier(.22,.61,.36,1);touch-action:pan-y}',
    '#asfOnboarding .ob-slide{flex:0 0 33.3333%;width:33.3333%;padding:6px 20px 4px;min-height:0}',
    '#asfOnboarding .ob-body{max-height:calc(92dvh - 168px);overflow-y:auto;-webkit-overflow-scrolling:touch;padding-bottom:6px}',
    '#asfOnboarding h2{margin:0 0 8px;font-size:19px;line-height:1.35;letter-spacing:-.4px;color:#1d2b34;font-weight:800;word-break:keep-all}',
    '#asfOnboarding .ob-desc{margin:0 0 16px;font-size:12.5px;line-height:1.65;color:#6f8794;word-break:keep-all}',
    '#asfOnboarding .ob-field{margin:0 0 14px}',
    '#asfOnboarding .ob-label{display:block;font-size:11px;font-weight:700;color:#8aa0ae;margin-bottom:7px;letter-spacing:.2px}',
    '#asfOnboarding .ob-langs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}',
    '#asfOnboarding .ob-lang{border:1px solid #dde9ef;background:#f8fbfd;color:#42596a;border-radius:12px;padding:11px 6px;font:600 13px/1.2 inherit;cursor:pointer}',
    '#asfOnboarding .ob-lang[aria-pressed="true"]{border-color:#7bbfd9;background:#eaf6fc;color:#2277a0;box-shadow:inset 0 0 0 1px #7bbfd9}',
    '#asfOnboarding .ob-themes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}',
    '#asfOnboarding .ob-theme{display:flex;flex-direction:column;align-items:center;gap:7px;border:1px solid #dde9ef;background:#f8fbfd;border-radius:15px;padding:9px 7px 10px;font:700 12px/1.2 inherit;color:#42596a;cursor:pointer}',
    '#asfOnboarding .ob-theme[aria-pressed="true"]{border-color:#3c8fb6;box-shadow:inset 0 0 0 1px #3c8fb6;color:#2277a0}',
    '#asfOnboarding .ob-mini{display:flex;flex-direction:column;gap:3px;width:100%;aspect-ratio:10/13;border-radius:9px;padding:5px;background:#fff;border:1px solid #e6eef3;overflow:hidden}',
    '#asfOnboarding .ob-mini-top{height:7px;border-radius:3px;background:#dcebf4}',
    '#asfOnboarding .ob-mini-cards{display:grid;grid-template-columns:repeat(3,1fr);gap:3px}',
    '#asfOnboarding .ob-mini-cards i{display:block;height:17px;border-radius:4px;background:#e9eef2}',
    '#asfOnboarding .ob-mini-cards i:first-child{background:#e7d3ca}',
    '#asfOnboarding .ob-mini-cards i:nth-child(2){background:#edcdd9}',
    '#asfOnboarding .ob-mini-lines{display:flex;flex-direction:column;gap:3px;margin-top:2px}',
    '#asfOnboarding .ob-mini-lines i{display:block;height:4px;border-radius:2px;background:#eef2f5}',
    '#asfOnboarding .ob-mini-lines i:first-child{width:72%;background:#e3ebf0}',
    '#asfOnboarding .ob-mini-bar{margin-top:auto;display:flex;justify-content:center;gap:3px;padding-top:3px}',
    '#asfOnboarding .ob-mini-bar i{display:block;width:14px;height:4px;border-radius:2px;background:#e3ebf0}',
    '#asfOnboarding .ob-mini.is-dark{background:#0d0d0e;border-color:#2a2c30}',
    '#asfOnboarding .ob-mini.is-dark .ob-mini-top{background:#2a2c30}',
    '#asfOnboarding .ob-mini.is-dark .ob-mini-cards i{background:#252629}',
    '#asfOnboarding .ob-mini.is-dark .ob-mini-cards i:nth-child(2){background:#3a2730}',
    '#asfOnboarding .ob-mini.is-dark .ob-mini-lines i{background:#212327}',
    '#asfOnboarding .ob-mini.is-dark .ob-mini-lines i:first-child{background:#2b2d31}',
    '#asfOnboarding .ob-mini.is-dark .ob-mini-bar i{background:#2b2d31}',
    '#asfOnboarding .ob-rows{display:flex;flex-direction:column;gap:9px;margin:0 0 4px}',
    '#asfOnboarding .ob-row{display:flex;align-items:center;gap:11px;border:1px solid #e7eff4;background:#fafdff;border-radius:14px;padding:10px 11px}',
    '#asfOnboarding .ob-thumb{flex:0 0 42px;width:42px;height:42px;border-radius:11px;background:#eef4f8 center/cover no-repeat;display:grid;place-items:center;overflow:hidden}',
    '#asfOnboarding .ob-thumb.brow{background-image:url("assets/home-brow.png")}',
    '#asfOnboarding .ob-thumb.lip{background-image:url("assets/home-lip.png")}',
    '#asfOnboarding .ob-thumb.combo{background:#fdeff4;border:1px solid #f6d9e4}',
    '#asfOnboarding .ob-thumb.combo svg{width:22px;height:22px;display:block}',
    '#asfOnboarding .ob-row-txt{min-width:0;display:flex;flex-direction:column;gap:3px}',
    '#asfOnboarding .ob-row-txt b{font-size:13px;font-weight:750;color:#22323d;letter-spacing:-.3px;word-break:keep-all}',
    '#asfOnboarding .ob-row-txt small{font-size:11px;line-height:1.5;color:#7c93a1;word-break:keep-all}',
    '#asfOnboarding .ob-booking{display:flex;align-items:center;gap:10px;border:1px solid #dbe9f1;background:#f4fafe;border-radius:14px;padding:12px 13px;margin:2px 0 12px}',
    '#asfOnboarding .ob-booking .ob-cal{flex:0 0 34px;width:34px;height:34px;border-radius:10px;background:#fff;border:1px solid #cfe3ef;display:grid;place-items:center;color:#2c85b0}',
    '#asfOnboarding .ob-booking .ob-cal svg{width:17px;height:17px}',
    '#asfOnboarding .ob-booking div{min-width:0}',
    '#asfOnboarding .ob-booking b{display:block;font-size:16px;font-weight:800;color:#1f6f96;letter-spacing:-.3px}',
    '#asfOnboarding .ob-booking small{display:block;font-size:11px;color:#7c93a1;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#asfOnboarding .ob-extra{margin:10px 2px 0;font-size:11px;line-height:1.6;color:#8aa0ae;word-break:keep-all}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-extra{color:#7B818A}',
    '#asfOnboarding .ob-note{margin:0;padding:11px 12px;border-radius:12px;background:#fff4f7;border:1px solid #f6d9e4;color:#9a4c66;font-size:11.5px;line-height:1.6;font-weight:650;word-break:keep-all}',
    '#asfOnboarding .ob-foot{flex:0 0 auto;padding:10px 20px calc(16px + env(safe-area-inset-bottom,0px));border-top:1px solid #eef3f6;background:#fff}',
    '#asfOnboarding .ob-dots{display:flex;justify-content:center;gap:6px;margin-bottom:11px}',
    '#asfOnboarding .ob-dot{width:7px;height:7px;padding:0;border:0;border-radius:999px;background:#d7e4ea;cursor:pointer;transition:width .2s,background .2s}',
    '#asfOnboarding .ob-dot[aria-current="true"]{width:20px;background:#3c8fb6}',
    '#asfOnboarding .ob-actions{display:flex;gap:8px}',
    '#asfOnboarding .ob-btn{flex:1;border:0;border-radius:13px;padding:14px 10px;font:800 14px/1.2 inherit;cursor:pointer;letter-spacing:-.2px}',
    '#asfOnboarding .ob-btn.primary{background:#3c8fb6;color:#fff;box-shadow:0 6px 16px rgba(60,143,182,.28)}',
    '#asfOnboarding .ob-btn.primary:active{background:#337ba0}',
    '#asfOnboarding .ob-btn.ghost{flex:0 0 34%;background:#eef5f9;color:#4b6876}',
    '#asfOnboarding .ob-btn[hidden]{display:none!important}',
    /* dark */
    'html[data-asf-theme="dark"] #asfOnboarding{background:rgba(0,0,0,.66)}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-card{background:#141416;border-color:rgba(255,255,255,.09);box-shadow:0 24px 70px rgba(0,0,0,.6)}',
    'html[data-asf-theme="dark"] #asfOnboarding h2{color:#F1F2F4}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-desc{color:#9AA0A8}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-step{color:#6E747D}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-skip{color:#9AA0A8}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-skip:active{background:#232326}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-label{color:#7B818A}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-lang{background:#1C1C1F;border-color:rgba(255,255,255,.12);color:#C9CDD4}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-lang[aria-pressed="true"]{background:rgba(240,98,146,.14);border-color:rgba(240,98,146,.7);color:#F48FB1;box-shadow:inset 0 0 0 1px rgba(240,98,146,.7)}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-theme{background:#1A1A1D;border-color:rgba(255,255,255,.12);color:#C9CDD4}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-theme[aria-pressed="true"]{border-color:#F06292;box-shadow:inset 0 0 0 1px #F06292;color:#F48FB1}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-mini{background:#0B0B0C;border-color:#2A2C30}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-mini:not(.is-dark){background:#fff;border-color:#e6eef3}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-row{background:#1A1A1D;border-color:rgba(255,255,255,.09)}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-row-txt b{color:#ECECEE}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-row-txt small{color:#8C929B}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-thumb.combo{background:rgba(240,98,146,.12);border-color:rgba(240,98,146,.35)}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-booking{background:#1A1A1D;border-color:rgba(255,255,255,.09)}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-booking .ob-cal{background:#232326;border-color:rgba(255,255,255,.12);color:#F48FB1}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-booking b{color:#F48FB1}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-booking small{color:#8C929B}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-note{background:rgba(240,98,146,.1);border-color:rgba(240,98,146,.3);color:#F0A9C0}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-foot{background:#141416;border-top-color:rgba(255,255,255,.08)}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-dot{background:#3A3D42}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-dot[aria-current="true"]{background:#F06292}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-btn.primary{background:#F06292;color:#1A1114;box-shadow:0 6px 18px rgba(240,98,146,.3)}',
    'html[data-asf-theme="dark"] #asfOnboarding .ob-btn.ghost{background:#232326;color:#D6D9DE}',
    /* 짧은 화면(구형 폰) — 미리보기를 낮춰 1장이 잘리지 않게 */
    '@media (max-height:720px){#asfOnboarding h2{font-size:17.5px}#asfOnboarding .ob-desc{font-size:12px;margin-bottom:12px}#asfOnboarding .ob-field{margin-bottom:11px}#asfOnboarding .ob-label{margin-bottom:6px}#asfOnboarding .ob-mini{aspect-ratio:auto;height:46px}#asfOnboarding .ob-mini-lines{display:none}#asfOnboarding .ob-lang{padding:9px 4px;font-size:12.5px}#asfOnboarding .ob-theme{padding:7px 6px 8px;gap:5px}#asfOnboarding .ob-body{max-height:calc(92dvh - 152px)}#asfOnboarding .ob-foot{padding-top:8px}}',
    /* 가로 모드 — 미리보기 없이 이름만 */
    '@media (max-height:480px){#asfOnboarding h2{font-size:15.5px;margin-bottom:6px}#asfOnboarding .ob-desc{font-size:11px;line-height:1.5;margin-bottom:9px}#asfOnboarding .ob-label{font-size:10px;margin-bottom:4px}#asfOnboarding .ob-field{margin-bottom:8px}#asfOnboarding .ob-slide{padding:2px 16px 2px}#asfOnboarding .ob-langs{grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}#asfOnboarding .ob-lang{padding:8px 2px;font-size:11px;border-radius:10px}#asfOnboarding .ob-mini{display:none}#asfOnboarding .ob-theme{padding:9px 6px;flex-direction:row;justify-content:center;gap:6px;border-radius:11px}#asfOnboarding .ob-body{max-height:calc(92dvh - 140px)}#asfOnboarding .ob-row{padding:7px 9px;gap:8px}#asfOnboarding .ob-thumb{flex-basis:30px;width:30px;height:30px;border-radius:8px}#asfOnboarding .ob-row-txt b{font-size:12px}#asfOnboarding .ob-row-txt small{font-size:10px}#asfOnboarding .ob-booking{padding:8px 10px;margin-bottom:8px}#asfOnboarding .ob-note{font-size:10.5px;padding:8px 10px}#asfOnboarding .ob-extra{font-size:10px;margin-top:7px}#asfOnboarding .ob-foot{padding-top:7px}#asfOnboarding .ob-dots{margin-bottom:7px}}',

  ].join('\n');

  var COMBO_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="#E0789E" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M8.5 13h7M8.5 16.5h4.5"/></svg>';
  var CAL_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="16" rx="4"/><path d="M8 3.5v3M16 3.5v3M3.5 10h17"/></svg>';

  var root = null, card = null, track = null, viewport = null;
  var index = 0;
  var resolvedKey = null;
  var lastFocus = null;
  var suppressClick = false;

  function currentUid() {
    try {
      var acct = window.ASSIFIT_ACCOUNT;
      if (acct && acct.uid) return String(acct.uid);
    } catch (e) {}
    try {
      var auth = window.firebase && window.firebase.auth ? window.firebase.auth() : null;
      var user = auth && auth.currentUser;
      if (user && user.uid) return String(user.uid);
      if (user && user.email) return 'email:' + String(user.email).toLowerCase();
    } catch (e) {}
    return 'local';
  }

  function storageKey() {
    var uid = currentUid();
    if (uid === 'local' && resolvedKey) return resolvedKey;
    resolvedKey = KEY_DONE + uid;
    return resolvedKey;
  }

  function alreadySeen() {
    try { return localStorage.getItem(storageKey()) === 'done' || localStorage.getItem(storageKey()) === 'skipped'; } catch (e) { return false; }
  }

  function markSeen(kind) {
    try { localStorage.setItem(storageKey(), kind || 'done'); } catch (e) {}
    clearPending();
  }

  /* 테마를 바꾸면 다른 주소(dark-1 ↔ B1-1)로 이동하므로, 온보딩 도중이었다는 표시를 남겨
     새 화면에서 계정 확인이 끝나는 즉시 같은 온보딩을 이어서 띄웁니다. */
  function pendingKey(uid) { return KEY_PENDING + (uid || currentUid()); }
  function setPending() {
    try { localStorage.setItem(pendingKey(), '1'); } catch (e) {}
  }
  function clearPending() {
    try { localStorage.removeItem(pendingKey()); localStorage.removeItem(KEY_PENDING + 'local'); } catch (e) {}
  }
  function hasPending() {
    var uid = currentUid();
    if (uid === 'local') return false;
    try { return localStorage.getItem(KEY_PENDING + uid) === '1'; } catch (e) { return false; }
  }

  function readyToShow() {
    try {
      if (document.documentElement.dataset.assifitPurchase !== 'verified') return false;
      var auth = document.getElementById('asfAuth');
      if (auth && !auth.hidden) return false;
      var gate = document.getElementById('assifitPurchaseGate');
      if (gate && !gate.hidden && gate.style.display !== 'none') return false;
      var premium = document.getElementById('assifitPremiumGate');
      if (premium && !premium.hidden) return false;
    } catch (e) { return false; }
    return true;
  }

  function slideMarkup() {
    return '' +
      '<div class="ob-viewport" data-ob="viewport"><div class="ob-track" data-ob="track">' +
        '<section class="ob-slide" data-ob="slide0"><div class="ob-body">' +
          '<h2 data-ob="s1t"></h2><p class="ob-desc" data-ob="s1d"></p>' +
          '<div class="ob-field"><span class="ob-label" data-ob="langLabel"></span>' +
            '<div class="ob-langs">' + LANGS.map(function (l) {
              return '<button type="button" class="ob-lang" data-lang="' + l[0] + '" data-i18n-skip aria-pressed="false">' + l[1] + '</button>';
            }).join('') + '</div></div>' +
          '<div class="ob-field"><span class="ob-label" data-ob="themeLabel"></span>' +
            '<div class="ob-themes">' +
              '<button type="button" class="ob-theme" data-theme="light" data-i18n-skip aria-pressed="false">' +
                '<span class="ob-mini"><span class="ob-mini-top"></span><span class="ob-mini-cards"><i></i><i></i><i></i></span><span class="ob-mini-lines"><i></i><i></i><i></i></span><span class="ob-mini-bar"><i></i><i></i></span></span>' +
                '<span data-ob="light"></span></button>' +
              '<button type="button" class="ob-theme" data-theme="dark" data-i18n-skip aria-pressed="false">' +
                '<span class="ob-mini is-dark"><span class="ob-mini-top"></span><span class="ob-mini-cards"><i></i><i></i><i></i></span><span class="ob-mini-lines"><i></i><i></i><i></i></span><span class="ob-mini-bar"><i></i><i></i></span></span>' +
                '<span data-ob="dark"></span></button>' +
            '</div></div>' +
        '</div></section>' +
        '<section class="ob-slide" data-ob="slide1"><div class="ob-body">' +
          '<h2 data-ob="s2t"></h2><p class="ob-desc" data-ob="s2d"></p>' +
          '<div class="ob-rows">' +
            '<div class="ob-row"><span class="ob-thumb brow" aria-hidden="true"></span><span class="ob-row-txt"><b data-ob="browT"></b><small data-ob="browD"></small></span></div>' +
            '<div class="ob-row"><span class="ob-thumb lip" aria-hidden="true"></span><span class="ob-row-txt"><b data-ob="lipT"></b><small data-ob="lipD"></small></span></div>' +
            '<div class="ob-row"><span class="ob-thumb combo" aria-hidden="true">' + COMBO_ICON + '</span><span class="ob-row-txt"><b data-ob="comboT"></b><small data-ob="comboD"></small></span></div>' +
          '</div>' +
        '</div></section>' +
        '<section class="ob-slide" data-ob="slide2"><div class="ob-body">' +
          '<h2 data-ob="s3t"></h2><p class="ob-desc" data-ob="s3d"></p>' +
          '<div class="ob-booking"><span class="ob-cal" aria-hidden="true">' + CAL_ICON + '</span><div><b data-ob="fakeTime"></b><small data-ob="fakeName"></small></div></div>' +
          '<p class="ob-note" data-ob="note"></p><p class="ob-extra" data-ob="s3x"></p>' +
        '</div></section>' +
      '</div></div>' +
      '<div class="ob-foot">' +
        '<div class="ob-dots" role="tablist">' +
          '<button type="button" class="ob-dot" data-goto="0" data-i18n-skip aria-current="true"></button>' +
          '<button type="button" class="ob-dot" data-goto="1" data-i18n-skip aria-current="false"></button>' +
          '<button type="button" class="ob-dot" data-goto="2" data-i18n-skip aria-current="false"></button>' +
        '</div>' +
        '<div class="ob-actions">' +
          '<button type="button" class="ob-btn ghost" data-ob="prev" data-i18n-skip hidden></button>' +
          '<button type="button" class="ob-btn primary" data-ob="next" data-i18n-skip></button>' +
        '</div>' +
      '</div>';
  }

  function build() {
    if (root) return root;
    if (!document.getElementById('asfOnboardingStyle')) {
      var style = document.createElement('style');
      style.id = 'asfOnboardingStyle';
      style.textContent = CSS;
      document.head.appendChild(style);
    }
    root = document.createElement('div');
    root.id = 'asfOnboarding';
    root.hidden = true;
    root.setAttribute('data-i18n-skip', '');
    root.innerHTML = '<div class="ob-card" role="dialog" aria-modal="true" aria-labelledby="obTitle" tabindex="-1">' +
      '<div class="ob-head"><span class="ob-step" data-ob="step"></span>' +
      '<button type="button" class="ob-skip" data-ob="skip" data-i18n-skip></button></div>' +
      slideMarkup() + '</div>';
    document.body.appendChild(root);

    card = root.querySelector('.ob-card');
    viewport = root.querySelector('[data-ob="viewport"]');
    track = root.querySelector('[data-ob="track"]');
    var h2 = card.querySelector('[data-ob="s1t"]');
    if (h2) h2.id = 'obTitle';

    root.querySelector('.ob-skip').addEventListener('click', function () { close('skipped'); });
    root.querySelector('[data-ob="prev"]').addEventListener('click', function () { go(index - 1); });
    root.querySelector('[data-ob="next"]').addEventListener('click', function () {
      if (index >= 2) { close('done'); return; }
      go(index + 1);
    });
    Array.prototype.forEach.call(root.querySelectorAll('[data-goto]'), function (dot) {
      dot.addEventListener('click', function () { go(Number(dot.dataset.goto)); });
    });
    Array.prototype.forEach.call(root.querySelectorAll('[data-lang]'), function (btn) {
      btn.addEventListener('click', function () { chooseLang(btn.dataset.lang); });
    });
    Array.prototype.forEach.call(root.querySelectorAll('[data-theme]'), function (btn) {
      btn.addEventListener('click', function () { chooseTheme(btn.dataset.theme); });
    });
    viewport.addEventListener('click', function (e) {
      if (!suppressClick) return;
      suppressClick = false;
      e.preventDefault();
      e.stopPropagation();
    }, true);

    bindSwipe();
    paint();
    return root;
  }

  function paint() {
    if (!root) return;
    var t = T();
    Array.prototype.forEach.call(root.querySelectorAll('[data-ob]'), function (el) {
      var key = el.getAttribute('data-ob');
      if (key === 'viewport' || key === 'track') return;
      var val = t[key];
      if (val == null) return;
      if (el.classList.contains('ob-btn') || el.classList.contains('ob-skip')) el.textContent = val;
      else el.textContent = val;
    });
    var prev = root.querySelector('[data-ob="prev"]');
    var next = root.querySelector('[data-ob="next"]');
    if (prev) prev.textContent = t.prev;
    if (next) next.textContent = index >= 2 ? t.start : t.next;
    var step = root.querySelector('[data-ob="step"]');
    if (step) step.textContent = (index + 1) + ' / 3';
    card.setAttribute('aria-label', t.dlg);
    Array.prototype.forEach.call(root.querySelectorAll('[data-lang]'), function (btn) {
      btn.setAttribute('aria-pressed', String(btn.dataset.lang === lang));
    });
    Array.prototype.forEach.call(root.querySelectorAll('[data-theme]'), function (btn) {
      btn.setAttribute('aria-pressed', String(btn.dataset.theme === theme));
    });
    var skip = root.querySelector('.ob-skip');
    if (skip) skip.setAttribute('aria-label', t.skip);
    fitHeight();
  }

  function go(next) {
    index = Math.max(0, Math.min(2, next));
    track.style.transform = 'translateX(' + (-index * 33.3333) + '%)';
    root.querySelector('[data-ob="prev"]').hidden = index === 0;
    Array.prototype.forEach.call(root.querySelectorAll('[data-goto]'), function (dot) {
      dot.setAttribute('aria-current', String(Number(dot.dataset.goto) === index));
    });
    var body = root.querySelectorAll('.ob-body')[index];
    if (body) body.scrollTop = 0;
    paint();
    fitHeight();
  }

  function fitHeight() {
    if (!root || !viewport) return;
    var slides = track.children;
    var active = slides[index];
    (window.requestAnimationFrame || function (f) { return setTimeout(f, 16); })(function () {
      if (!active) return;
      var h = active.offsetHeight;
      if (h > 0) viewport.style.height = h + 'px';
    });
  }

  function bindSwipe() {
    var startX = 0, startY = 0, dx = 0, dy = 0, dragging = false, active = false, pid = null;
    var width = 1;
    viewport.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      active = true; dragging = false; dx = 0; dy = 0; startX = e.clientX; startY = e.clientY;
      pid = e.pointerId;
      width = viewport.clientWidth || 1;
      track.style.transition = 'none';
    });
    viewport.addEventListener('pointermove', function (e) {
      if (!active || e.pointerId !== pid) return;
      dx = e.clientX - startX; dy = e.clientY - startY;
      if (!dragging) {
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
        dragging = true;
        try { viewport.setPointerCapture(pid); } catch (err) {}
      }
      var base = -index * width;
      var move = base + dx;
      var min = -2 * width, max = 0;
      if (move > max) move = max + (move - max) * 0.35;
      if (move < min) move = min + (move - min) * 0.35;
      track.style.transform = 'translateX(' + move + 'px)';
    });
    function finish(e) {
      if (!active) return;
      active = false;
      track.style.transition = '';
      if (dragging) {
        suppressClick = Math.abs(dx) > 8;
        if (dx < -45 && index < 2) go(index + 1);
        else if (dx > 45 && index > 0) go(index - 1);
        else go(index);
      }
      dragging = false; dx = 0; dy = 0; pid = null;
    }
    viewport.addEventListener('pointerup', finish);
    viewport.addEventListener('pointercancel', finish);
    viewport.addEventListener('pointerleave', finish);
  }

  function chooseLang(code) {
    if (['ko', 'en', 'ja', 'zh'].indexOf(code) < 0) return;
    lang = code;
    try { localStorage.setItem(KEY_LANG, code); } catch (e) {}
    if (window.assifitI18n && typeof window.assifitI18n.setLang === 'function') {
      try { window.assifitI18n.setLang(code); } catch (e) {}
    }
    try { document.dispatchEvent(new CustomEvent('assifit:langchange', { detail: { lang: code } })); } catch (e) {}
    paint();
  }

  function chooseTheme(next) {
    if (next !== 'dark' && next !== 'light') return;
    if (next === theme) { paint(); return; }
    try { localStorage.setItem(KEY_THEME, next); } catch (e) {}
    setPending();
    var base = path.slice(0, path.indexOf('/' + m[1] + '/') + 1);
    location.href = base + (next === 'dark' ? 'dark-1/?theme=dark' : 'B1-1/?theme=light');
  }

  function open(force) {
    build();
    if (!force && alreadySeen()) return;
    if (root.hidden === false) return;
    lastFocus = document.activeElement;
    index = 0;
    track.style.transition = 'none';
    go(0);
    track.style.transition = '';
    root.hidden = false;
    document.documentElement.setAttribute('data-asf-theme', theme);
    try {
      document.body.style.overflow = 'hidden';
      card.focus({ preventScroll: true });
    } catch (e) {}
  }

  function close(kind) {
    if (!root || root.hidden) return;
    markSeen(kind);
    root.hidden = true;
    try { document.body.style.overflow = ''; } catch (e) {}
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
    try { document.dispatchEvent(new CustomEvent('assifit:onboarding-done', { detail: { result: kind } })); } catch (e) {}
  }

  var pendingTimer = null;
  function maybeShow() {
    if (hasPending()) {
      if (alreadySeen()) { clearPending(); return; }
      if (root && root.hidden === false) return;
      var loginBox = document.getElementById('asfAuth');
      if (loginBox && !loginBox.hidden) { /* 로그인·이용권 화면이 아직 떠 있으면 그 뒤로 미룹니다 */
        if (pendingTimer) clearTimeout(pendingTimer);
        pendingTimer = setTimeout(maybeShow, 500);
        return;
      }
      open(false);
      return;
    }
    if (!readyToShow()) return;
    if (alreadySeen()) return;
    open(false);
  }

  /* 하단 바의 [도움말] — 언제든 다시 보기 */
  function addHelpTrigger() {
    var row = document.querySelector('.asf-locale .asf-action-row');
    if (!row) { return false; }
    if (document.getElementById('asfOnboardingHelp')) return true;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'asfOnboardingHelp';
    btn.className = 'asf-theme';
    btn.setAttribute('data-i18n-skip', '');
    btn.addEventListener('click', function () { open(true); });
    var themeBtn = document.getElementById('asfThemeToggle');
    if (themeBtn && themeBtn.parentNode === row) row.insertBefore(btn, themeBtn);
    else row.appendChild(btn);
    return true;
  }
  function syncHelpLabel() {
    var btn = document.getElementById('asfOnboardingHelp');
    if (btn) btn.textContent = T().help;
  }

  function boot() {
    document.documentElement.setAttribute('data-asf-theme', theme);
    build();
    paint();
    if (!addHelpTrigger()) {
      var tries = 0;
      var timer = setInterval(function () {
        if (addHelpTrigger() || ++tries > 40) clearInterval(timer);
      }, 250);
    }
    syncHelpLabel();
    new MutationObserver(function () { maybeShow(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-assifit-purchase'] });
    var auth = document.getElementById('asfAuth');
    if (auth) new MutationObserver(function () { setTimeout(maybeShow, 260); }).observe(auth, { attributes: true, attributeFilter: ['hidden'] });
    document.addEventListener('assifit:account', function () { setTimeout(maybeShow, 120); });
    if (hasPending()) { setTimeout(maybeShow, 300); setTimeout(maybeShow, 1200); }
    setTimeout(maybeShow, 900);
    setTimeout(maybeShow, 2200);
    setTimeout(maybeShow, 4200);
    setTimeout(syncHelpLabel, 1500);
    document.addEventListener('keydown', function (e) {
      if (!root || root.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); close('skipped'); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); if (index < 2) go(index + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); if (index > 0) go(index - 1); }
    });
    window.addEventListener('resize', fitHeight);
    window.addEventListener('orientationchange', function () { setTimeout(fitHeight, 250); });
    document.addEventListener('assifit:langchange', function () {
      lang = readLang();
      paint();
      syncHelpLabel();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();

  window.assifitOnboarding = { open: function () { open(true); }, show: function () { open(true); }, reset: function () { try { localStorage.removeItem(storageKey()); } catch (e) {} } };
})();
