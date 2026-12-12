/* 어시핏 해외(미국·일본·중국) 동의서·기록지 데이터
 * 근거: downloads/global-consent/00~03 (2026-12-12 조사·초안)
 * ⚠ 변호사 검토 전 초안입니다. 정식 출시 전 현지 검토가 필요합니다.
 */
window.ASFIT_GLOBAL_DOCS = {
  /* ───────────────────────── 미국 (CA · TX · NY) ───────────────────────── */
  US: {
    label: { ko: '미국', en: 'United States', ja: 'アメリカ', zh: '美国' },
    docs: [
      {
        id: 'consent',
        title: 'INFORMED CONSENT FOR PERMANENT MAKEUP (BODY ART)',
        subtitle: 'California · Texas · New York — attach the state module that applies',
        blocks: [
          { t: 'warn', text: '**Draft pending local legal review.** Do not delete the sentences in bold: state law requires them.' },
          { t: 'h2', text: 'Client information' },
          { t: 'fields', items: [
            { id: 'name', label: 'Full legal name' },
            { id: 'dob', label: 'Date of birth', type: 'date' },
            { id: 'age', label: 'Age' },
            { id: 'idtype', label: 'Photo ID type', type: 'select', options: ["Driver's license", 'Passport', 'State ID', 'Military ID'] },
            { id: 'idnum', label: 'ID number (verified in person)' },
            { id: 'phone', label: 'Phone', type: 'tel' },
            { id: 'email', label: 'Email' },
            { id: 'address', label: 'Address', wide: true },
            { id: 'emergency', label: 'Emergency contact (name / relationship / phone)', wide: true },
            { id: 'procedure', label: 'Procedure(s)', wide: true, placeholder: 'Eyebrows (microblading / hairstroke / powder / combo), eyeliner, lips, scalp' },
            { id: 'site', label: 'Body site(s)' },
            { id: 'pdate', label: 'Date of procedure', type: 'date' },
            { id: 'practitioner', label: 'Practitioner name and registration / permit No.' },
            { id: 'facility', label: 'Facility name, address, phone', wide: true }
          ] },
          { t: 'h', text: '1. Description of the procedure' },
          { t: 'p', text: 'Permanent makeup is a form of body art in which pigment is inserted into the skin with a needle device to create the appearance of eyebrows, eyeliner, lips, or hairline density. The procedure may involve [number] session(s) of approximately [ ] minutes, using [technique]. A topical anesthetic may be applied. Touch-up sessions, if any, are governed by the terms below.' },
          { t: 'h', text: '2. What to expect after the procedure, and possible complications' },
          { t: 'p', text: 'Some redness, swelling, tenderness, minor bleeding, bruising, dryness, flaking, and color intensification are normal during healing, typically for [ ] days. Final color may take [4–6] weeks to settle. Healing varies with skin type, medication, aftercare, and lifestyle.' },
          { t: 'p', text: 'Possible complications include, but are not limited to: infection; allergic reaction to pigment, latex, anesthetic, or aftercare products; cold sore (herpes) outbreak at the site; scarring or keloid formation; granuloma; pigment migration or blurring; uneven, asymmetric, or patchy color; color change (including fading, darkening, or shifting tone); nerve irritation; and the need for medical treatment.' },
          { t: 'h', text: '3. Permanent nature of body art' },
          { t: 'p', text: 'Body art is a permanent change to your appearance. Removal may be expensive, may require multiple sessions, may leave scarring or pigment residue, and may not restore your skin to its exact original condition. No result can be guaranteed, and the final appearance depends on your skin, healing, and aftercare.' },
          { t: 'h', text: '4. FDA notice regarding inks, dyes, and pigments' },
          { t: 'warn', text: 'Tattoo inks, dyes, and pigments have **not been approved by the U.S. Food and Drug Administration** for injection into the skin, and the health consequences of using these products are not fully known. Some people have experienced allergic reactions and other adverse reactions to permanent makeup pigments.' },
          { t: 'h', text: '5. Aftercare instructions (received in writing)' },
          { t: 'p', text: 'You will receive written aftercare instructions that include all of the following:' },
          { t: 'ul', items: [
            '**Care of the procedure site** — keep the area clean and dry as instructed; do not pick or scratch; apply the recommended ointment as directed.',
            '**Restrictions on physical activity** — for at least [2] weeks, avoid bathing the site directly, swimming and recreational water activities, saunas, gardening, and contact with animals; avoid excessive sweating, sun exposure, and makeup over the site during healing.',
            '**Signs and symptoms of infection** — redness, swelling, tenderness of the procedure site, red streaks running from the site toward the heart, elevated body temperature, or pus-like drainage.',
            '**Signs and symptoms that indicate you need to seek medical care** — spreading redness or streaking, fever, increasing pain, pus, blistering, severe swelling, or any reaction that concerns you. Seek medical attention promptly, and notify the studio.'
          ] },
          { t: 'h', text: '6. Client medical questionnaire' },
          { t: 'p', text: 'You have completed and signed the Medical History Questionnaire (separate tab). You confirm that your answers are true and complete to the best of your knowledge, and you will tell the practitioner if anything changes before the procedure.' },
          { t: 'h', text: '7. Age and identity' },
          { t: 'warn', text: 'You certify that you are at least **18 years of age**, that the ID presented is your own, and that you are not under the influence of alcohol or drugs.' },
          { t: 'h', text: '8. Voluntary consent' },
          { t: 'p', text: 'You have had the opportunity to ask questions, and all of your questions have been answered to your satisfaction. You understand that you may decline the procedure or withdraw this consent at any time before the procedure begins. You voluntarily consent to the procedure described above. **This consent does not waive any right to care that meets the applicable standard, and does not release the practitioner from liability for negligence.**' },
          { t: 'h2', text: 'State modules — attach the one that applies' },
          { t: 'h', text: 'California (Health & Safety Code §119303)' },
          { t: 'p', text: 'This consent and the medical questionnaire satisfy California Health & Safety Code §119303. The client has read, completed, and signed this form before the procedure. The practitioner\'s registration and the facility\'s permit are available for inspection. Confidential medical information will be maintained or disposed of in compliance with applicable state and federal privacy laws, and will not be sold, shared, or transferred.' },
          { t: 'h', text: 'Texas (25 Tex. Admin. Code §229.401–413)' },
          { t: 'p', text: 'Before the procedure, the client was informed **verbally and in writing** about the possible risks and dangers of the procedure, including discomfort or pain, the permanence of the markings, the risk of infection, and the possibility of allergic reaction to pigments or other materials. The client has received a copy of the written care instructions and has read and understands them. This record is kept at least two years after the date of the last entry. To report a diagnosed infection or adverse reaction: Texas DSHS, 1-888-839-6676.' },
          { t: 'h', text: 'Texas — minor cover-up exception (otherwise 18+)' },
          { t: 'p', text: 'Use only where the procedure covers an existing tattoo containing obscene or offensive language or symbols, gang-related names or markings, drug-related names or pictures, or other markings that the parent, guardian, or a court considers it is in the minor\'s best interest to cover. The parent or guardian is physically present, has executed the parental consent affidavit, and has presented evidence of identity and status. Follow §229.406(d) exactly.' },
          { t: 'h', text: 'New York (PHL §467 · NYC Health Code §22-11)' },
          { t: 'p', text: '**Single-use needle confirmation.** The practitioner presented all single-use needles in their sterile, sealed packages, explained that only approved ink handling procedures would be used, and opened all single-use needles in the client\'s presence. A copy of this confirmation is given to the client and retained by the studio for not less than seven years.' },
          { t: 'p', text: '**NYC:** this written consent records the client\'s name, age, date of birth, address, telephone number, date of tattooing, and body site tattooed, and is retained for two years after the date of application.' },
          { t: 'warn', text: 'Tattooing a person under 18 years of age is a violation of New York State Penal Law §260.21 **regardless of parental consent**.' },
          { t: 'h2', text: 'Signatures' },
          { t: 'sign', nameLabel: 'Name (print)', signLabel: 'Signature', dateLabel: 'Date / time', items: ['Client', 'Practitioner (I explained the above and answered questions)', 'Interpreter, if used'] }
        ]
      },
      {
        id: 'questionnaire',
        title: 'MEDICAL HISTORY QUESTIONNAIRE',
        subtitle: 'California §119303(b) — complete and sign separately',
        blocks: [
          { t: 'warn', text: 'Answer every item. "Yes" or "Not sure" does not automatically disqualify you, but it requires a conversation with the practitioner before the procedure.' },
          { t: 'yn', items: [
            { id: 'q1', q: '**CA** Are you pregnant, or could you be pregnant? Are you nursing?' },
            { id: 'q2', q: '**CA** Have you ever had a herpes (cold sore) infection at or near the proposed site?' },
            { id: 'q3', q: '**CA** Do you have diabetes?' },
            { id: 'q4', q: '**CA** Are you allergic to latex, antibiotics, anesthetics, metals, or pigments?' },
            { id: 'q5', q: '**CA** Do you have hemophilia or another bleeding disorder?' },
            { id: 'q6', q: '**CA** Do you have cardiac valve disease or a heart condition?' },
            { id: 'q7', q: 'Do you have high blood pressure or a history of stroke?' },
            { id: 'q8', q: '**CA** Are you taking any medication, or have you taken medication recently — including antibiotics, blood thinners, aspirin, or steroids?' },
            { id: 'q9', q: '**CA** Do you have other risk factors for bloodborne pathogen exposure (hepatitis B or C, HIV, recent needle exposure)?' },
            { id: 'q10', q: 'Have you had a keloid or excessive scarring, or slow wound healing?' },
            { id: 'q11', q: 'Do you have a skin condition at the site (wound, eczema, psoriasis, infection, rash)?' },
            { id: 'q12', q: 'Have you had cosmetic tattooing or permanent makeup at this site before? When, and what was the result?' },
            { id: 'q13', q: 'Have you had facial injectables or fillers near the site? When?' },
            { id: 'q14', q: 'Have you had a reaction to a previous tattoo or permanent makeup (infection, granuloma, color change)?' },
            { id: 'q15', q: 'Have you consumed alcohol in the last 24 hours, or used recreational drugs?' },
            { id: 'q16', q: 'Do you have a bleeding, fainting, seizure, or anxiety disorder that may affect the procedure?' },
            { id: 'q17', q: 'Is there anything else the practitioner should know?' }
          ] },
          { t: 'sign', items: ['Client signature / date', 'Practitioner review / date'] }
        ]
      },
      {
        id: 'aftercare',
        title: 'AFTERCARE INSTRUCTIONS AND ACKNOWLEDGMENT',
        subtitle: 'Texas §229.408 requires the signed acknowledgment in the client record',
        blocks: [
          { t: 'h', text: 'Day 1–7' },
          { t: 'ul', items: [
            'Wash hands before touching the site. Clean gently as instructed; pat dry with a clean paper towel.',
            'Do not pick, scratch, or peel flaking skin.',
            'Apply the recommended ointment thinly, as directed.',
            'Avoid direct bathing of the site, swimming, saunas, hot tubs, gardening, and contact with animals for at least [2] weeks.',
            'Avoid makeup over the site, heavy sweating, and direct sun exposure during healing.',
            'Do not shave or wax the site until healed.'
          ] },
          { t: 'h', text: 'Signs of infection — contact the studio and seek care' },
          { t: 'p', text: 'Redness, swelling, tenderness, red streaks running from the site toward the heart, elevated body temperature, or pus-like drainage.' },
          { t: 'h', text: 'Seek medical care promptly if you have' },
          { t: 'p', text: 'Spreading redness or streaking, fever, increasing pain, pus, blistering, severe swelling, or any reaction that concerns you. Then notify the studio so the reaction can be recorded and, where required, reported.' },
          { t: 'h', text: 'Follow-up' },
          { t: 'p', text: 'Final color is usually visible after about [4–6] weeks. A touch-up, if included, is scheduled after healing. Touch-ups needed because of poor aftercare may be charged.' },
          { t: 'warn', text: '**Acknowledgement (client):** I received a copy of these written aftercare instructions, I have read them, and I understand them. I understand the signs of infection and when to seek medical care.' },
          { t: 'sign', items: ['Client'] }
        ]
      },
      {
        id: 'photo',
        title: 'PHOTO RELEASE',
        subtitle: 'Separate and optional — declining does not affect your care or the price',
        blocks: [
          { t: 'p', text: 'I authorize [Facility] to photograph and record the procedure area and my face, before, during, and after the procedure, and to use the images as indicated below. **This is optional. Declining does not affect my care or the price, unless I separately chose a photo-discount promotion.**' },
          { t: 'fields', items: [
            { id: 'images', label: 'Images taken', type: 'select', options: ['Photos', 'Video', 'Both'] },
            { id: 'framing', label: 'Framing', type: 'select', options: ['Procedure area only', 'Masked / cropped face', 'Full face'] },
            { id: 'internal', label: 'Internal use (clinical record, in-studio training)' },
            { id: 'public', label: 'Public marketing (website, social, print, ads, broadcast)' }
          ] },
          { t: 'h', text: 'Terms' },
          { t: 'ul', items: [
            'My name, phone number, and address will not be published.',
            'Images may be cropped, color-corrected, or captioned; they will not be altered to misrepresent results.',
            'Use period: until I withdraw consent or the business closes, whichever is earlier.',
            'I may withdraw consent at any time by contacting [contact]. After withdrawal, no new use will be made; material already distributed may not be recoverable.',
            'I understand that I have rights under applicable right-of-publicity and privacy law, and that this release is limited to the scope above.'
          ] },
          { t: 'sign', items: ['Client'] }
        ]
      },
      {
        id: 'privacy',
        title: 'PRIVACY NOTICE AND ACKNOWLEDGMENT',
        subtitle: 'Not HIPAA-covered in most studios — state privacy law applies',
        blocks: [
          { t: 'h', text: 'What we collect' },
          { t: 'p', text: 'Name, contact details, date of birth, ID verification result, medical history, procedure records, photographs (if consented), payment records.' },
          { t: 'h', text: 'Why' },
          { t: 'p', text: 'To assess whether the procedure is safe for you, to perform and follow up on the procedure, to keep the records required by state or county law, and to contact you about your appointment and aftercare.' },
          { t: 'h', text: 'How long' },
          { t: 'p', text: 'Consent forms, questionnaires, and procedure records for [ ] years, and at least the period required by law (Texas: 2 years from the last entry; New York: needle confirmation 7 years and NYC consent 2 years). Photographs: per your photo release.' },
          { t: 'h', text: 'Who sees it' },
          { t: 'p', text: 'Your practitioner and staff who need it; inspectors and health authorities where the law requires; no one else without your consent, except as required by law. We do not sell, share, or transfer your information.' },
          { t: 'h', text: 'Your choices' },
          { t: 'p', text: 'You may ask to see, correct, or delete your records (subject to legally required retention), and you may withdraw photo consent at any time.' },
          { t: 'warn', text: '**HIPAA:** This studio is generally not a HIPAA-covered entity, because it does not transmit health information electronically in connection with a standard HIPAA transaction. We nevertheless treat your health information as confidential and comply with applicable state privacy law.' },
          { t: 'sign', items: ['Client'] }
        ]
      },
      {
        id: 'record',
        title: 'TREATMENT RECORD',
        subtitle: 'Practitioner-completed · keep per state requirement (TX 2 years · NY 7 years needle)',
        blocks: [
          { t: 'h', text: 'Facility / practitioner' },
          { t: 'fields', items: [
            { id: 'biz', label: 'Business name / owner' },
            { id: 'addr', label: 'Address / phone', wide: true },
            { id: 'prac', label: 'Practitioner name' },
            { id: 'reg', label: 'State / county registration or permit No. / expiry' },
            { id: 'permit', label: 'Facility permit No. / expiry' }
          ] },
          { t: 'h', text: 'Client and procedure' },
          { t: 'fields', items: [
            { id: 'cname', label: 'Client name / DOB' },
            { id: 'cid', label: 'ID type and number verified' },
            { id: 'date', label: 'Date / time of procedure', type: 'date' },
            { id: 'site', label: 'Body site and area (cm)' },
            { id: 'desire', label: "Client's desired result (in the client's words)", wide: true, type: 'area' },
            { id: 'plan', label: 'Proposed technique / design / color and any difference explained', wide: true, type: 'area' },
            { id: 'final', label: 'Final technique / design / color', wide: true }
          ] },
          { t: 'h', text: 'Materials (one block per product)' },
          { t: 'table', head: ['Item', 'Product 1', 'Product 2', 'Product 3'], rows: [
            ['Needle / cartridge brand, type', '', '', ''],
            ['Needle lot No.', '', '', ''],
            ['Anesthetic — brand / lot / amount', '', '', ''],
            ['Pigment brand', '', '', ''],
            ['Pigment product / color No.', '', '', ''],
            ['Pigment lot / expiry', '', '', ''],
            ['Pigment amount (mL) / mixing ratio', '', '', ''],
            ['Single-use needle opened in client\'s presence', '', '', '']
          ] },
          { t: 'h', text: 'Course, complications, aftercare' },
          { t: 'fields', items: [
            { id: 'heal', label: 'Healing course and any adverse reaction', wide: true, type: 'area' },
            { id: 'after', label: 'Aftercare given (written copy)', wide: true, type: 'area' },
            { id: 'next', label: 'Next check / touch-up date', type: 'date' },
            { id: 'contact', label: 'Contact number for follow-up' }
          ] },
          { t: 'sign', items: ['Client', 'Practitioner'] }
        ]
      }
    ]
  },

  /* ───────────────────────── 일본 (アートメイク) ───────────────────────── */
  JP: {
    label: { ko: '일본', en: 'Japan', ja: '日本', zh: '日本' },
    docs: [
      {
        id: 'consent',
        title: 'アートメイク施術同意書',
        subtitle: '医師法17条・24条／2026-03-31施行の診療録記載要件に対応',
        blocks: [
          { t: 'warn', text: '**この書類は弁護士・行政書士の確認前の草案です。太字の文は法的に必要な記載のため削除しないでください。**' },
          { t: 'h2', text: '患者情報' },
          { t: 'fields', items: [
            { id: 'name', label: '氏名' },
            { id: 'dob', label: '生年月日', type: 'date' },
            { id: 'age', label: '年齢' },
            { id: 'addr', label: '住所', wide: true },
            { id: 'tel', label: '電話番号', type: 'tel' },
            { id: 'email', label: 'メールアドレス' },
            { id: 'emergency', label: '緊急連絡先（氏名・続柄・電話）', wide: true },
            { id: 'chartno', label: '診療録番号' },
            { id: 'site', label: '施術部位', type: 'select', options: ['眉毛', 'アイライン', 'リップ', '頭皮・ヘアライン', 'その他'] },
            { id: 'date', label: '施術予定日', type: 'date' },
            { id: 'doctor', label: '説明・指示を行った医師（氏名・医師免許番号）', wide: true },
            { id: 'practitioner', label: '施術者（氏名・資格・免許番号）' },
            { id: 'clinic', label: '医療機関名・所在地・電話番号', wide: true }
          ] },
          { t: 'h', text: '1. 施術の内容' },
          { t: 'p', text: '本施術は、針先に色素を付け、皮膚に色素を入れることで眉毛・アイライン・リップ・頭皮の見た目を整える医療行為です。本日は[ ]回目、所要時間は約[ ]分、手技は[ ]で行います。必要に応じて表面麻酔を使用します。追加施術（リタッチ）の可否・回数・時期は下記のとおりです。' },
          { t: 'h', text: '2. 施術後の経過と起こりうる合併症' },
          { t: 'p', text: '施術直後から数日間、発赤・腫れ・痛み・内出血・かさぶた・色素の濃さの変化が生じることがあります。色素が落ち着くまで通常[4〜6]週間かかり、個人差があります。' },
          { t: 'warn', text: '起こりうる合併症には、感染、色素・麻酔薬・テープ等へのアレルギー、施術部位のヘルペス再発、瘢痕・ケロイド、色素の移動・にじみ、左右差・まだら、色調の変化（退色・暗転・変色）、神経の刺激症状、医療機関での治療が必要となる状態などがあります。**本施術は、施術者の過失による責任を免除するものではありません。**' },
          { t: 'h', text: '3. リスクと代替手段、費用' },
          { t: 'table', head: ['項目', '内容'], rows: [
            ['主なリスク・副作用', ''],
            ['ダウンタイム', ''],
            ['代替手段', ''],
            ['費用（自由診療・保険適用外）', ''],
            ['リタッチの条件', '']
          ] },
          { t: 'h', text: '4. 使用する医薬品・医療機器' },
          { t: 'p', text: '**未承認の医薬品・医療機器を使用する場合は、その旨と入手経路を説明し、同意を得ます。**' },
          { t: 'table', head: ['区分', '製品名', '製造販売元', 'ロット番号', '使用量'], rows: [
            ['色素', '', '', '', ''],
            ['表面麻酔', '', '', '', ''],
            ['針・カートリッジ', '', '', '', '']
          ] },
          { t: 'checks', items: [
            { id: 'approved', label: '国内承認品のみ使用' },
            { id: 'unapproved', label: '未承認品を使用（内容を記載）' }
          ] },
          { t: 'fields', items: [{ id: 'unapprovedNote', label: '未承認品の内容・入手経路', wide: true, type: 'area' }] },
          { t: 'h', text: '5. 確認事項' },
          { t: 'checks', items: [
            { id: 'c1', label: '施術の方法、経過、リスク、合併症、後遺症について説明を受け、理解しました。' },
            { id: 'c2', label: '施術部位の状態、既往歴、服薬、アレルギーについて、問診票に事実を記載しました。' },
            { id: 'c3', label: '色素が長期に残ること、除去が困難で費用と回数を要すること、元の皮膚の状態に完全には戻らないことを理解しました。' },
            { id: 'c4', label: '仕上がりには個人差があり、写真・シミュレーションと同一の結果を保証するものではないと理解しました。' },
            { id: 'c5', label: '施術を受けない選択ができること、施術開始前であればいつでも同意を撤回できることを説明されました。' },
            { id: 'c6', label: '異常が生じた場合の連絡先、受診が必要な症状、アフターケアの方法について説明を受けました。' },
            { id: 'c7', label: '18歳未満の場合は、保護者の同意を得ています。' }
          ] },
          { t: 'fields', items: [{ id: 'guardian', label: '保護者氏名（18歳未満の場合）' }] },
          { t: 'p', text: '上記を理解し、説明を受けた内容に同意して施術を受けます。' },
          { t: 'h2', text: '署名' },
          { t: 'sign', nameLabel: '氏名', signLabel: '署名', dateLabel: '日時', items: ['患者本人', '保護者（18歳未満の場合）', '説明した医師', '施術者'] }
        ]
      },
      {
        id: 'questionnaire',
        title: '問診票（既往歴・服薬・アレルギー）',
        subtitle: '要配慮個人情報 — 利用目的の特定・同意が必要（個人情報保護法20条・21条）',
        blocks: [
          { t: 'warn', text: '記入内容は**要配慮個人情報**として、下記の利用目的の範囲でのみ使用します。記入したくない項目は空欄にし、口頭で担当者にお伝えいただくこともできます（その場合、施術をお断りすることがあります）。' },
          { t: 'yn', head: ['#', '質問', 'はい', 'いいえ', '不明', '詳細'], items: [
            { id: 'q1', q: '現在、妊娠中または妊娠の可能性がありますか。授乳中ですか。' },
            { id: 'q2', q: '施術部位にヘルペス（口唇ヘルペスを含む）が出たことがありますか。' },
            { id: 'q3', q: '糖尿病、心疾患（弁膜症を含む）、高血圧、血液の病気がありますか。' },
            { id: 'q4', q: 'ケロイド・瘢痕になりやすい体質ですか。' },
            { id: 'q5', q: '薬・麻酔・色素・テープ・ラテックス等のアレルギーがありますか。' },
            { id: 'q6', q: '現在服用している薬がありますか（抗凝固薬、アスピリン、ステロイド、サプリを含む）。' },
            { id: 'q7', q: '最近1か月以内に、皮膚科の治療・美容施術・注入治療を受けましたか。' },
            { id: 'q8', q: '施術部位に、傷・湿疹・炎症・発疹がありますか。' },
            { id: 'q9', q: '以前にアートメイク・タトゥーを受けたことがありますか（部位・時期・経過）。' },
            { id: 'q10', q: 'B型肝炎・C型肝炎・HIV等の感染症の診断を受けたことがありますか。' },
            { id: 'q11', q: 'てんかん、失神、脳梗塞等の既往がありますか。' },
            { id: 'q12', q: '過去24時間以内にお酒を飲みましたか。' },
            { id: 'q13', q: 'その他、施術にあたり伝えておきたいことがありますか。' }
          ] },
          { t: 'h', text: '利用目的と同意' },
          { t: 'p', text: '記入いただいた健康に関する情報（既往歴・服薬・アレルギー・妊娠等）は、次の目的で取得し、利用します。①施術の可否の判断 ②施術内容の選択 ③施術中・施術後の体調確認 ④診療録への記載と保存 ⑤アフターケア・再施術のご案内。' },
          { t: 'checks', items: [{ id: 'agree', label: '上記の目的で、健康に関する情報を取得することに同意します。' }] },
          { t: 'sign', items: ['患者署名 / 日付', '確認した医師・スタッフ / 日付'] }
        ]
      },
      {
        id: 'record',
        title: '施術記録（診療録補助）',
        subtitle: '医師法24条・施行規則23条／主訴・希望する治療内容は必須記載（2026-03-31〜）',
        blocks: [
          { t: 'warn', text: '**診療録は作成日から5年間の保存が義務です（医師法24条2項）。美容医療では「患者の主訴」と「希望する治療の内容」が必須記載事項です。**' },
          { t: 'h2', text: '医療機関・施術者' },
          { t: 'fields', items: [
            { id: 'clinic', label: '医療機関名 / 管理者' },
            { id: 'addr', label: '所在地 / 電話', wide: true },
            { id: 'dept', label: '診療科 / 標榜' },
            { id: 'doctor', label: '医師氏名・医師免許番号' },
            { id: 'practitioner', label: '施術者氏名・資格・免許番号' },
            { id: 'chartno', label: '診療録番号' }
          ] },
          { t: 'h', text: '患者・施術' },
          { t: 'fields', items: [
            { id: 'pname', label: '患者氏名 / 生年月日 / 年齢' },
            { id: 'paddr', label: '住所 / 電話', wide: true },
            { id: 'date', label: '施術日時', type: 'date' },
            { id: 'site', label: '施術部位・範囲（縦×横 cm）' },
            { id: 'complaint', label: '患者の主訴（患者が述べた悩み・希望）', wide: true, type: 'area' },
            { id: 'wish', label: '希望する治療の内容（患者の希望）', wide: true, type: 'area' },
            { id: 'finding', label: '医師の診察所見（皮膚・毛の状態、既往の色素・瘢痕）', wide: true, type: 'area' },
            { id: 'proposal', label: '医師が提案した治療内容と、患者の希望と異なる場合の説明', wide: true, type: 'area' },
            { id: 'agreed', label: '最終的に合意した手技・デザイン・色', wide: true },
            { id: 'consentno', label: '同意書番号 / 写真ファイル番号' }
          ] },
          { t: 'h', text: '使用材料（製品ごとに1ブロック）' },
          { t: 'table', head: ['項目', '製品1', '製品2', '製品3'], rows: [
            ['針・カートリッジ 製造元 / 製品名', '', '', ''],
            ['針の種類・規格 / ロット番号', '', '', ''],
            ['表面麻酔 製造元 / 製品名 / ロット / 使用量', '', '', ''],
            ['色素 製造元 / ブランド', '', '', ''],
            ['色素 製品名・色番号', '', '', ''],
            ['色素 ロット番号 / 使用期限', '', '', ''],
            ['色素 使用量（mL） / 調合比', '', '', ''],
            ['未承認品の使用 有無・説明の有無', '', '', '']
          ] },
          { t: 'h', text: '経過・アフターケア' },
          { t: 'fields', items: [
            { id: 'course', label: '施術中の経過・使用量・出血の程度', wide: true, type: 'area' },
            { id: 'reaction', label: '施術後の経過・異常の有無', wide: true, type: 'area' },
            { id: 'aftercare', label: 'アフターケア指導の内容（書面交付）', wide: true, type: 'area' },
            { id: 'next', label: '次回確認・リタッチ予定日', type: 'date' }
          ] },
          { t: 'sign', items: ['患者', '医師', '施術者'] }
        ]
      },
      {
        id: 'aftercare',
        title: 'アフターケア・注意事項',
        subtitle: '施術後1〜2週間の注意／異常時の連絡先',
        blocks: [
          { t: 'h', text: '施術当日〜7日' },
          { t: 'ul', items: [
            '施術部位に触れる前によく手を洗ってください。',
            'かさぶた・皮むけは無理に取らないでください。',
            '指定の軟膏を薄く塗ってください。',
            '2週間は施術部位を直接洗う・泳ぐ・サウナ・動物との接触を避けてください。',
            '治癒するまで施術部位へのメイク・強い発汗・直射日光を避けてください。'
          ] },
          { t: 'h', text: '感染のサイン（医療機関を受診）' },
          { t: 'p', text: '発赤・腫れ・痛みの増悪、施術部位から心臓方向へ向かう赤い線、発熱、膿のような分泌物。' },
          { t: 'h', text: '異常を感じたとき' },
          { t: 'fields', items: [
            { id: 'clinicTel', label: '連絡先（院）', type: 'tel' },
            { id: 'emergency', label: '休日・夜間の連絡先', type: 'tel' }
          ] },
          { t: 'checks', items: [{ id: 'given', label: '書面のアフターケア説明を受け取り、内容を理解しました。' }] },
          { t: 'sign', items: ['患者'] }
        ]
      },
      {
        id: 'photo',
        title: '写真・動画の撮影と使用に関する同意',
        subtitle: '広告利用は医療広告ガイドラインの制限に従う',
        blocks: [
          { t: 'p', text: '施術の記録および仕上がりの確認のために、施術部位の写真・動画を撮影します。' },
          { t: 'fields', items: [
            { id: 'recordUse', label: '記録用（診療録・院内共有）', type: 'select', options: ['同意する', '同意しない'] },
            { id: 'training', label: '院内教育用', type: 'select', options: ['同意する', '同意しない'] },
            { id: 'public', label: '広告・SNS等での公開', type: 'select', options: ['同意する', '同意しない'] }
          ] },
          { t: 'warn', text: '**医療広告ガイドラインにより、施術前後の写真は詳細な説明を付さない限り広告に使用できません。体験談のみの広告もできません。**' },
          { t: 'ul', items: [
            '氏名・連絡先・住所は公開しません。',
            '公開する場合も、トリミング・色調補正の範囲を超えて結果を偽って加工しません。',
            '同意はいつでも撤回できます。撤回後は新たな使用を行いません（すでに配布した資料の回収は難しい場合があります）。'
          ] },
          { t: 'sign', items: ['患者'] }
        ]
      }
    ]
  },

  /* ───────────────────────── 중국 (生活美容 / 医疗美容) ───────────────────────── */
  CN: {
    label: { ko: '중국', en: 'China', ja: '中国', zh: '中国' },
    docs: [
      {
        id: 'living',
        title: '半永久（文饰）服务告知与风险提示书',
        subtitle: '生活美容机构版 — 客户签名后留存',
        blocks: [
          { t: 'warn', text: '**本文件为当地律师及卫生监督实务审核前的草案。粗体内容请勿删除。**' },
          { t: 'h2', text: '机构信息' },
          { t: 'fields', items: [
            { id: 'org', label: '机构名称' },
            { id: 'license', label: '统一社会信用代码 / 营业执照号' },
            { id: 'addr', label: '地址 / 电话', wide: true },
            { id: 'operator', label: '操作者姓名 / 从业年限 / 培训证明', wide: true },
            { id: 'date', label: '服务日期', type: 'date' }
          ] },
          { t: 'h2', text: '客户信息' },
          { t: 'fields', items: [
            { id: 'name', label: '姓名' },
            { id: 'dob', label: '出生日期', type: 'date' },
            { id: 'age', label: '年龄' },
            { id: 'idtype', label: '证件类型', type: 'select', options: ['身份证', '护照', '其他'] },
            { id: 'idno', label: '证件号码（已核验原件）' },
            { id: 'tel', label: '联系电话', type: 'tel' },
            { id: 'addr', label: '住址', wide: true },
            { id: 'emergency', label: '紧急联系人 / 关系 / 电话', wide: true }
          ] },
          { t: 'warn', text: '**本人确认已年满18周岁。本机构不向未成年人提供文身（含半永久）服务。**' },
          { t: 'h', text: '一、服务内容' },
          { t: 'p', text: '本次服务为半永久化妆（文饰），通过针刺将色料植入皮肤表层，以改善眉毛/眼线/唇部/发际线的外观。本次为第[ ]次，预计用时约[ ]分钟，采用[ ]手法。' },
          { t: 'fields', items: [
            { id: 'item', label: '项目', type: 'select', options: ['眉部', '眼线', '唇部', '发际线', '其他'] },
            { id: 'area', label: '部位与范围（cm）' },
            { id: 'round', label: '本次第几次' },
            { id: 'tech', label: '手法 / 设计 / 颜色' }
          ] },
          { t: 'h', text: '二、可能出现的反应与风险' },
          { t: 'p', text: '操作后数日内可能出现红肿、疼痛、结痂、脱皮、颜色偏深等现象，通常[4〜6]周稳定，因人而异。' },
          { t: 'p', text: '可能出现的风险包括：感染；对色料、麻药、敷料过敏；局部疱疹复发；瘢痕或瘢痕疙瘩；色料晕染、扩散；左右不对称、上色不均；颜色变化（褪色、变暗、变色）；需要到医院治疗的情况。' },
          { t: 'h', text: '三、重要提示' },
          { t: 'ul', items: [
            '半永久化妆**不是永久性的**，但色料可能长期留存；去除困难，可能需要多次处理并产生额外费用，且不能保证恢复原状。',
            '效果因人而异（肤质、作息、术后护理、用药等），本机构**不对具体效果作出保证**，照片、效果图为示意。',
            '色料不属于化妆品，目前**没有统一的国家标准**。本机构使用的产品信息见操作记录。',
            '您有权拒绝本次服务，并可在开始前随时撤回同意。'
          ] },
          { t: 'h', text: '四、术后注意事项（已书面交付）' },
          { t: 'ul', items: [
            '保持操作部位清洁干燥，按指导涂抹修复产品；不要抠抓结痂。',
            '[2]周内避免泡澡、游泳、桑拿、剧烈运动、暴晒，避免接触动物及粉尘环境。',
            '出现红肿加重、沿部位向心性红线、发热、化脓，请联系本机构。',
            '出现红肿扩散、发热、疼痛加剧、化脓、水疱、严重肿胀，请及时就医。'
          ] },
          { t: 'h', text: '五、确认' },
          { t: 'checks', items: [
            { id: 'c1', label: '我已阅读并理解上述内容，已就疑问提问并得到答复。' },
            { id: 'c2', label: '我已如实填写健康与禁忌情况问询表。' },
            { id: 'c3', label: '我自愿接受本次服务。' }
          ] },
          { t: 'sign', nameLabel: '姓名', signLabel: '签名', dateLabel: '日期', items: ['客户', '操作者'] }
        ]
      },
      {
        id: 'medical',
        title: '医疗美容知情同意书',
        subtitle: '医疗美容机构版 — 《医疗美容服务管理办法》第十九条',
        blocks: [
          { t: 'warn', text: '依据《医疗美容服务管理办法》第十九条：执业医师实施治疗前，必须向就医者本人或亲属**书面告知适应症、禁忌症、医疗风险和注意事项**，并取得本人或监护人的**签字同意**。' },
          { t: 'h2', text: '机构与人员' },
          { t: 'fields', items: [
            { id: 'org', label: '医疗机构名称' },
            { id: 'license', label: '《医疗机构执业许可证》登记号 / 诊所备案号' },
            { id: 'dept', label: '诊疗科目（须含医疗美容科）' },
            { id: 'addr', label: '地址 / 电话', wide: true },
            { id: 'doctor', label: '主诊医师姓名 / 医师执业证书编码' },
            { id: 'operator', label: '操作者姓名 / 资格' },
            { id: 'chartno', label: '病历号' }
          ] },
          { t: 'h2', text: '就医者信息' },
          { t: 'fields', items: [
            { id: 'name', label: '姓名 / 性别 / 出生日期 / 年龄' },
            { id: 'idno', label: '证件类型及号码（已核验）' },
            { id: 'contact', label: '联系电话 / 住址', wide: true },
            { id: 'emergency', label: '紧急联系人 / 关系 / 电话', wide: true },
            { id: 'allergy', label: '过敏史', wide: true }
          ] },
          { t: 'h', text: '一、诊断与主诉' },
          { t: 'fields', items: [
            { id: 'complaint', label: '患者主诉', wide: true, type: 'area' },
            { id: 'wish', label: '希望达到的效果（就医者原话）', wide: true, type: 'area' }
          ] },
          { t: 'h', text: '二、治疗方案' },
          { t: 'fields', items: [
            { id: 'item', label: '治疗项目', type: 'select', options: ['眉部文饰', '眼线文饰', '唇部文饰', '发际线', '其他'] },
            { id: 'area', label: '部位与范围（cm）' },
            { id: 'tech', label: '技术 / 设计 / 颜色' },
            { id: 'times', label: '次数与间隔' }
          ] },
          { t: 'h', text: '三、适应症与禁忌症' },
          { t: 'p', text: '**适应症：**希望改善眉形/眼线/唇色/发际线外观，且无下列禁忌症者。' },
          { t: 'p', text: '**禁忌症：**妊娠期、哺乳期；瘢痕体质；凝血功能障碍或正在使用抗凝药物；施术部位感染、湿疹、活动性皮炎；未控制的糖尿病、高血压、心脏病；免疫抑制状态；对色料、麻药过敏；精神疾病或不能配合者；18周岁以下。' },
          { t: 'h', text: '四、医疗风险与注意事项' },
          { t: 'p', text: '可能出现：感染、过敏、疱疹复发、瘢痕或瘢痕疙瘩、色料扩散或变色、左右不对称、上色不均、需要再次治疗等。色料可能长期留存，去除困难且不能保证恢复原状。' },
          { t: 'p', text: '术后注意事项：保持清洁干燥、按指导护理、避免泡澡游泳桑拿暴晒、出现红肿加重或发热及时就医。' },
          { t: 'h', text: '五、替代方案与费用' },
          { t: 'fields', items: [
            { id: 'alt', label: '替代方案', wide: true },
            { id: 'fee', label: '费用（明码标价，含后续处理）', wide: true }
          ] },
          { t: 'h', text: '六、确认' },
          { t: 'checks', items: [
            { id: 'c1', label: '医师已向我书面告知适应症、禁忌症、医疗风险和注意事项，我已理解。' },
            { id: 'c2', label: '我已如实提供健康、用药、过敏史。' },
            { id: 'c3', label: '我自愿接受本次治疗，并同意按医嘱进行术后护理与复诊。' }
          ] },
          { t: 'sign', nameLabel: '姓名', signLabel: '签名', dateLabel: '日期', items: ['就医者本人', '监护人（如有）', '主诊医师', '操作者'] }
        ]
      },
      {
        id: 'questionnaire',
        title: '健康与禁忌情况问询表',
        subtitle: '含敏感个人信息处理的单独同意（PIPL 第28·29条）',
        blocks: [
          { t: 'warn', text: '以下信息属于**敏感个人信息**，仅用于判断能否安全施术、选择治疗方案、术中术后观察、病历记载与术后随访。**单独同意**如下。' },
          { t: 'yn', head: ['#', '问题', '是', '否', '不确定', '说明'], items: [
            { id: 'q1', q: '是否怀孕、可能怀孕或哺乳？' },
            { id: 'q2', q: '施术部位是否出现过疱疹（含口唇疱疹）？' },
            { id: 'q3', q: '是否有糖尿病、心脏病（含瓣膜病）、高血压、血液病？' },
            { id: 'q4', q: '是否属于瘢痕体质？' },
            { id: 'q5', q: '是否对药物、麻药、色料、胶带、乳胶等过敏？' },
            { id: 'q6', q: '是否正在服药（抗凝药、阿司匹林、激素、保健品）？' },
            { id: 'q7', q: '近1个月内是否做过皮肤科治疗、美容项目或注射？' },
            { id: 'q8', q: '施术部位是否有伤口、湿疹、炎症、皮疹？' },
            { id: 'q9', q: '以前是否做过半永久/文身（部位、时间、恢复情况）？' },
            { id: 'q10', q: '是否被诊断过乙肝、丙肝、HIV等传染病？' },
            { id: 'q11', q: '是否有癫痫、晕厥、脑梗等病史？' },
            { id: 'q12', q: '24小时内是否饮酒？' }
          ] },
          { t: 'checks', items: [{ id: 'agree', label: '我单独同意按上述目的处理我的健康与禁忌信息。' }] },
          { t: 'sign', items: ['客户 / 日期', '机构确认人 / 日期'] }
        ]
      },
      {
        id: 'record',
        title: '操作记录 / 病历（辅助）',
        subtitle: '医疗美容：门诊病历保存15年／生活美容：无法定年限，建议长期留存',
        blocks: [
          { t: 'h2', text: '机构与人员' },
          { t: 'fields', items: [
            { id: 'org', label: '机构名称 / 统一社会信用代码' },
            { id: 'license', label: '执业许可证号 / 备案号' },
            { id: 'doctor', label: '主诊医师 / 执业证号' },
            { id: 'operator', label: '操作者 / 资格' },
            { id: 'chartno', label: '病历号' },
            { id: 'date', label: '操作日期', type: 'date' }
          ] },
          { t: 'h', text: '客户与操作' },
          { t: 'fields', items: [
            { id: 'name', label: '姓名 / 出生日期 / 年龄' },
            { id: 'idno', label: '证件号码（已核验）' },
            { id: 'area', label: '部位与范围（cm）' },
            { id: 'complaint', label: '主诉 / 希望效果', wide: true, type: 'area' },
            { id: 'plan', label: '方案 / 技术 / 设计 / 颜色', wide: true, type: 'area' },
            { id: 'final', label: '最终确认的手技与配色', wide: true }
          ] },
          { t: 'h', text: '使用材料' },
          { t: 'table', head: ['项目', '产品1', '产品2', '产品3'], rows: [
            ['针 / 针头 品牌·规格', '', '', ''],
            ['针 批号 / 有效期', '', '', ''],
            ['麻药 品牌 / 批号 / 用量', '', '', ''],
            ['色料 品牌 / 色号', '', '', ''],
            ['色料 批号 / 有效期', '', '', ''],
            ['色料 用量（mL）/ 配比', '', '', ''],
            ['是否使用未注册产品及说明', '', '', '']
          ] },
          { t: 'h', text: '过程与术后' },
          { t: 'fields', items: [
            { id: 'course', label: '术中情况、出血、用量', wide: true, type: 'area' },
            { id: 'reaction', label: '术后反应 / 异常', wide: true, type: 'area' },
            { id: 'aftercare', label: '术后告知内容（书面交付）', wide: true, type: 'area' },
            { id: 'next', label: '复诊 / 补色日期', type: 'date' }
          ] },
          { t: 'sign', items: ['客户', '操作者', '医师（医疗美容）'] }
        ]
      },
      {
        id: 'photo',
        title: '照片使用与个人信息单独同意',
        subtitle: '人脸为敏感个人信息；广告使用须符合医疗广告规定',
        blocks: [
          { t: 'p', text: '为记录操作过程与效果，将拍摄施术部位照片。人脸照片属于敏感个人信息，需**单独同意**。' },
          { t: 'fields', items: [
            { id: 'record', label: '记录与复诊使用', type: 'select', options: ['同意', '不同意'] },
            { id: 'training', label: '内部培训使用', type: 'select', options: ['同意', '不同意'] },
            { id: 'public', label: '对外宣传使用', type: 'select', options: ['同意', '不同意'] }
          ] },
          { t: 'warn', text: '**医疗美容广告需取得《医疗广告审查证明》；术前术后对比、患者案例、制造容貌焦虑的内容不得发布。**' },
          { t: 'ul', items: [
            '不公开姓名、联系方式、住址。',
            '不通过修图夸大或伪造效果。',
            '可随时撤回同意；撤回后不再新增使用（已发布的材料可能无法全部收回）。'
          ] },
          { t: 'sign', items: ['客户'] }
        ]
      }
    ]
  }
};
