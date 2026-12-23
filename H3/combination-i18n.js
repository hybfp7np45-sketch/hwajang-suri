/* 화장수리 H3 · 동의서 조합 작성(combination.html) 4개 언어 사전 — assifit_lang(ko/en/ja/zh) */
(window.ASFIT_DICT_ADD||function(o){var d=window.ASFIT_I18N_DICT=window.ASFIT_I18N_DICT||{};for(var k in o)if(Object.prototype.hasOwnProperty.call(o,k))d[k]=o[k];})({
  '동의서 조합 작성 · 화장수리': { en: 'Fill in consent set · Hwajang Suri', ja: '同意書セット入力・ファジャンスリ', zh: '填写同意书组合 · 花水里' },
  '‹ 홈': { en: '‹ Home', ja: '‹ ホーム', zh: '‹ 首页' },
  '전체 보기': { en: 'Fit page', ja: '全体表示', zh: '整页显示' },
  '작성본 미리보기': { en: 'Preview filled forms', ja: '記入済みをプレビュー', zh: '预览已填写内容' },
  'PDF 저장 / 공유': { en: 'Save / share PDF', ja: 'PDF保存 / 共有', zh: '保存 / 分享 PDF' },
  '작성 문서 순서': { en: 'Document order', ja: '作成書類の順番', zh: '填写文件顺序' },
  '조합을 불러오고 있어요…': { en: 'Loading the set…', ja: 'セットを読み込んでいます…', zh: '正在加载组合…' },
  '‹ 이전 문서': { en: '‹ Previous document', ja: '‹ 前の書類', zh: '‹ 上一份文件' },
  '다음 문서 ›': { en: 'Next document ›', ja: '次の書類 ›', zh: '下一份文件 ›' },
  '조합 작성본 미리보기': { en: 'Preview filled set', ja: '入力済みセットのプレビュー', zh: '预览已填写的组合' },
  '작성한 PDF 저장': { en: 'Save filled PDF', ja: '作成したPDFを保存', zh: '保存已填写的 PDF' },
  'PDF를 만들었어요.': { en: 'PDF created.', ja: 'PDFを作成しました。', zh: 'PDF 已生成。' },
  'PDF 저장 링크로 저장해 주세요.': { en: 'Please save it using the PDF link.', ja: 'PDF保存リンクから保存してください。', zh: '请通过 PDF 保存链接保存。' },
  '조합을 찾을 수 없어요.': { en: 'Could not find the set.', ja: 'セットが見つかりません。', zh: '找不到该组合。' },
  '홈 전체보기에서 동의서 조합을 먼저 만들어 주세요.': { en: 'Create a consent set in Home → View all first.', ja: 'ホームの「すべて見る」で同意書セットを先に作成してください。', zh: '请先在首页的“查看全部”中创建同意书组合。' },
  '원본을 찾을 수 없는 문서가 있어요. 전체보기에서 조합을 수정해 주세요.': { en: "A document's original could not be found. Edit the set in View all.", ja: '原本が見つからない書類があります。「すべて見る」でセットを修正してください。', zh: '有找不到原件的文件。请在“查看全部”中修改组合。' },
  '문서를 불러오지 못했어요.': { en: 'Could not load the document.', ja: '書類を読み込めませんでした。', zh: '无法加载文件。' },
  '작성 내용을 확인해 주세요.': { en: 'Please check the filled details.', ja: '入力内容を確認してください。', zh: '请检查填写内容。' }
});

/* 동적으로 조합되는 문구(쪽 번호·문서 제목·화장수리 꼬리표) */
(window.ASFIT_PATTERN_ADD||function(l){var a=window.ASFIT_I18N_PATTERNS=window.ASFIT_I18N_PATTERNS||[];for(var i=0;i<l.length;i++)a.push(l[i]);})([
  { re: /^(.+)을 불러오지 못했어요\. 다시 시도해 주세요\.$/, fn: function (m, l) {
      var t = (window.assifitI18n && window.assifitI18n.t) ? window.assifitI18n.t(m[1]) : m[1];
      if (l === 'ja') return t + 'を読み込めませんでした。もう一度お試しください。';
      if (l === 'zh') return '无法加载 ' + t + '。请重试。';
      return 'Could not load ' + t + '. Please try again.';
    } },
  { re: /^(\d+) \/ (\d+) 문서를 준비하고 있어요…$/, fn: function (m, l) {
      if (l === 'ja') return '書類 ' + m[1] + ' / ' + m[2] + ' を準備しています…';
      if (l === 'zh') return '正在准备第 ' + m[1] + ' / ' + m[2] + ' 份文件…';
      return 'Preparing document ' + m[1] + ' / ' + m[2] + '…';
    } },
  { re: /^조합 작성본 (\d+)쪽$/, fn: function (m, l) {
      if (l === 'ja') return '入力済みセット ' + m[1] + 'ページ';
      if (l === 'zh') return '已填写组合第 ' + m[1] + ' 页';
      return 'Filled set page ' + m[1];
    } },
  { re: /^(\d+) \/ (\d+)쪽$/, fn: function (m, l) {
      if (l === 'ja') return m[1] + ' / ' + m[2] + 'ページ';
      if (l === 'zh') return '第 ' + m[1] + ' / ' + m[2] + ' 页';
      return m[1] + ' / ' + m[2];
    } },
  { re: /^(.+) · 화장수리$/, fn: function (m, l) {
      if (l === 'ja') return m[1] + '・ファジャンスリ';
      if (l === 'zh') return m[1] + ' · 花水里';
      return m[1] + ' · Hwajang Suri';
    } }
]);
