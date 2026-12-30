const crypto = require('crypto');
const { onCall, onRequest, HttpsError } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const admin = require('firebase-admin');

admin.initializeApp();

const POPBILL_LINK_ID = defineSecret('POPBILL_LINK_ID');
const POPBILL_SECRET_KEY = defineSecret('POPBILL_SECRET_KEY');
const POPBILL_CORP_NUM = defineSecret('POPBILL_CORP_NUM');
const POPBILL_SENDER = defineSecret('POPBILL_SENDER');
// 팝빌 중계 프록시(iwinv 국내 고정 IP 서버). 팝빌이 해외로 판정하는 Cloud Functions 공유 IP 대신
// 국내 IP(49.247.133.117)에서 팝빌 API를 호출하도록 경로를 바꾼다.
const RELAY_BASE_URL = defineSecret('RELAY_BASE_URL');
const RELAY_AUTH_TOKEN = defineSecret('RELAY_AUTH_TOKEN');
const POPBILL_SECRETS = [POPBILL_LINK_ID, POPBILL_SECRET_KEY, POPBILL_CORP_NUM, POPBILL_SENDER, RELAY_BASE_URL, RELAY_AUTH_TOKEN];
// Secret Manager 값 끝에 줄바꿈·공백이 붙어 있으면 HTTP 헤더에서 ERR_INVALID_CHAR 로 실패하므로 항상 잘라서 쓴다.
const popbillSecret = (secret) => String(secret.value() || '').trim();

exports.sendAssifitSms = onCall(
  { region: 'asia-northeast3', secrets: POPBILL_SECRETS },
  async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', '로그인이 필요합니다.');
    const { receiver, message, reserveAt, subject = '화장수리 안내', requestNum } = request.data || {};
    if (!/^01[0-9]{8,9}$/.test(String(receiver || '').replace(/-/g, ''))) {
      throw new HttpsError('invalid-argument', '수신번호가 올바르지 않습니다.');
    }
    if (!message || String(message).length > 1000) {
      throw new HttpsError('invalid-argument', '문자 내용이 없거나 너무 깁니다.');
    }
    if (requestNum && !/^[A-Za-z0-9_-]{1,36}$/.test(String(requestNum))) {
      throw new HttpsError('invalid-argument', '요청번호 형식이 올바르지 않습니다.');
    }

    const normalized = String(receiver).replace(/-/g, '');
    let reserveDT = '';
    if (reserveAt) {
      const date = new Date(reserveAt);
      if (Number.isNaN(date.getTime())) throw new HttpsError('invalid-argument', '예약시간이 올바르지 않습니다.');
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
      }).formatToParts(date).reduce((acc, part) => ({ ...acc, [part.type]: part.value }), {});
      reserveDT = `${parts.year}${parts.month}${parts.day}${parts.hour}${parts.minute}${parts.second}`;
    }
    const stableRequestNum = requestNum ? String(requestNum) : `assifit_${request.auth.uid.slice(0, 8)}_${Date.now()}`;
    try {
      const result = await dispatchPopbill({
        channel: 'LMS', receiver: normalized, receiverName: '', subject: String(subject).slice(0, 32),
        message: String(message), templateCode: '', fallbackSms: false, reserveDT,
      }, stableRequestNum);
      await admin.firestore().collection('messageLogs').doc(stableRequestNum).set({
        uid: request.auth.uid, type: 'xms', receiver: normalized, receiverName: '', reserveDT: reserveDT || null,
        status: 'accepted', result, createdAt: admin.firestore.FieldValue.serverTimestamp()
      });
      return { ok: true, requestNum: stableRequestNum, result };
    } catch (error) {
      await admin.firestore().collection('messageLogs').doc(stableRequestNum).set({
        uid: request.auth.uid, type: 'xms', receiver: normalized, reserveDT: reserveDT || null,
        status: 'failed', errorCode: error.code || null, errorMessage: error.message || String(error),
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });
      throw new HttpsError('internal', '팝빌 문자 접수에 실패했습니다.', { code: error.code || null });
    }
  }
);

const messagingOptions = {
  region: 'asia-northeast3',
  secrets: POPBILL_SECRETS,
};

// 국내 고정 IP 중계 프록시(iwinv) 호출. 팝빌 자격증명은 요청 본문에 담아 TLS로만 전달하며
// 중계 서버는 받은 값으로 그 요청만 처리하고 저장하지 않는다.
async function callRelay(path, body) {
  const base = popbillSecret(RELAY_BASE_URL).replace(/\/+$/, '');
  if (!base) throw Object.assign(new Error('팝빌 중계 서버 주소가 설정되지 않았습니다.'), { code: 'RELAY_NOT_CONFIGURED' });
  let response;
  try {
    response = await fetch(`${base}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'x-relay-token': popbillSecret(RELAY_AUTH_TOKEN) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(25000),
    });
  } catch (error) {
    throw Object.assign(new Error('팝빌 중계 서버에 연결하지 못했습니다.'), { code: 'RELAY_NETWORK_ERROR' });
  }
  let data = null;
  try { data = await response.json(); } catch (error) { data = null; }
  if (!response.ok || !data || data.ok !== true) {
    const error = new Error((data && data.error && data.error.message) || `팝빌 중계 서버 오류 (HTTP ${response.status})`);
    error.code = (data && data.error && data.error.code) || `RELAY_HTTP_${response.status}`;
    throw error;
  }
  return data.result;
}

function relayCredentials() {
  return {
    linkId: popbillSecret(POPBILL_LINK_ID), secretKey: popbillSecret(POPBILL_SECRET_KEY), isTest: true,
    corpNum: popbillSecret(POPBILL_CORP_NUM), sender: popbillSecret(POPBILL_SENDER),
  };
}

function cleanPhone(value) {
  return String(value || '').replace(/\D/g, '');
}

function toReserveDT(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new HttpsError('invalid-argument', '예약시간이 올바르지 않습니다.');
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).formatToParts(date).reduce((acc, part) => ({ ...acc, [part.type]: part.value }), {});
  return `${parts.year}${parts.month}${parts.day}${parts.hour}${parts.minute}${parts.second}`;
}

function seoulStamp(value) {
  const date = value ? new Date(value) : new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).formatToParts(date).reduce((acc, part) => ({ ...acc, [part.type]: part.value }), {});
  return `${parts.year}${parts.month}${parts.day}${parts.hour}${parts.minute}${parts.second}`;
}

function makeRequestNum(uid, seed) {
  const hash = crypto.createHash('sha256').update(`${uid}:${seed}:${Date.now()}`).digest('hex').slice(0, 18);
  return `asf_${uid.slice(0, 8)}_${hash}`.slice(0, 36);
}

function normalizePayload(data = {}) {
  const receiver = cleanPhone(data.receiver);
  const channel = String(data.channel || 'LMS').toUpperCase();
  const message = String(data.message || '').trim();
  if (!/^01[016789]\d{7,8}$/.test(receiver)) throw new HttpsError('invalid-argument', '수신번호가 올바르지 않습니다.');
  if (!['SMS', 'LMS', 'ATA'].includes(channel)) throw new HttpsError('invalid-argument', '발송 종류가 올바르지 않습니다.');
  if (!message || message.length > (channel === 'ATA' ? 1300 : 1000)) throw new HttpsError('invalid-argument', '발송 내용이 없거나 너무 깁니다.');
  if (channel === 'ATA' && !String(data.templateCode || '').trim()) throw new HttpsError('invalid-argument', '알림톡 승인 템플릿 코드가 필요합니다.');
  return {
    receiver,
    receiverName: String(data.receiverName || '').slice(0, 70),
    channel,
    message,
    templateCode: String(data.templateCode || '').trim(),
    fallbackSms: data.fallbackSms !== false,
    subject: String(data.subject || '화장수리 안내').slice(0, 32),
    reserveDT: toReserveDT(data.reserveAt),
  };
}

async function dispatchPopbill(payload, requestNum) {
  // 문자(SMS/LMS)·알림톡(ATA) 모두 iwinv 국내 고정 IP 중계 서버를 거쳐 팝빌로 접수한다.
  return callRelay('/v1/send', {
    ...relayCredentials(),
    channel: payload.channel, receiver: payload.receiver, receiverName: payload.receiverName,
    subject: payload.subject, message: payload.message, templateCode: payload.templateCode,
    fallbackSms: payload.fallbackSms !== false, reserveDT: payload.reserveDT || '',
    requestNum, senderName: '화장수리',
  });
}

async function cancelPopbill(channel, requestNum) {
  return callRelay('/v1/cancel', {
    ...relayCredentials(),
    channel, requestNum,
  });
}

async function saveMessageLog(requestNum, values) {
  await admin.firestore().collection('messageLogs').doc(requestNum).set({
    ...values, updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  }, { merge: true });
}

async function sendMessageHandler(request) {
  if (!request.auth) throw new HttpsError('unauthenticated', '로그인이 필요합니다.');
  const payload = normalizePayload(request.data || {});
  const requestNum = request.data?.requestNum
    ? String(request.data.requestNum)
    : makeRequestNum(request.auth.uid, payload.receiver);
  if (!/^[A-Za-z0-9_-]{1,36}$/.test(requestNum)) throw new HttpsError('invalid-argument', '요청번호 형식이 올바르지 않습니다.');
  try {
    const result = await dispatchPopbill(payload, requestNum);
    await saveMessageLog(requestNum, {
      uid: request.auth.uid, type: payload.channel, receiver: payload.receiver,
      receiverName: payload.receiverName || '',
      reserveDT: payload.reserveDT || null, status: 'accepted', result,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return { ok: true, requestNum, result };
  } catch (error) {
    await saveMessageLog(requestNum, {
      uid: request.auth.uid, type: payload.channel, receiver: payload.receiver,
      reserveDT: payload.reserveDT || null, status: 'failed',
      errorCode: error.code || null, errorMessage: error.message || String(error),
    });
    throw new HttpsError('internal', '팝빌 발송 접수에 실패했습니다.', { code: error.code || null });
  }
}

exports.sendAssifitMessage = onCall(messagingOptions, sendMessageHandler);

exports.scheduleAssifitReminder = onCall(messagingOptions, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', '로그인이 필요합니다.');
  const bookingId = String(request.data?.bookingId || '').trim();
  if (!bookingId || bookingId.length > 120) throw new HttpsError('invalid-argument', '예약 식별값이 필요합니다.');
  const rules = Array.isArray(request.data?.rules) ? request.data.rules : [request.data || {}];
  const old = await admin.firestore().collection('scheduledMessages')
    .where('uid', '==', request.auth.uid).where('bookingId', '==', bookingId).get();
  const stampNow = seoulStamp();
  for (const doc of old.docs) {
    const previous = doc.data();
    // 예약 시각이 이미 지난 건은 팝빌이 발송했거나 취소할 수 없으므로 취소 호출을 건너뛰고 기록만 정리한다.
    const reservePassed = Boolean(previous.reserveDT) && String(previous.reserveDT) <= stampNow;
    if (previous.status === 'accepted' && previous.requestNum && !reservePassed) {
      try { await cancelPopbill(previous.channel, previous.requestNum); }
      catch (error) { throw new HttpsError('failed-precondition', '기존 예약발송 취소에 실패했습니다.', { code: error.code || null }); }
      await saveMessageLog(previous.requestNum, { status: 'cancelled', cancelReason: '예약 정보 변경' });
    }
    await doc.ref.delete();
  }
  if (request.data?.autoSend !== true) return { ok: true, status: 'disabled', count: 0 };
  const accepted = [];
  for (let i = 0; i < rules.length; i += 1) {
    const data = { ...request.data, ...rules[i] };
    const payload = normalizePayload(data);
    if (!payload.reserveDT) throw new HttpsError('invalid-argument', '자동발송 예약시간이 필요합니다.');
    const requestNum = makeRequestNum(request.auth.uid, `${bookingId}_${i}`);
    try {
      const result = await dispatchPopbill(payload, requestNum);
      const record = { uid: request.auth.uid, bookingId, ruleIndex: i, requestNum,
        channel: payload.channel, receiver: payload.receiver, receiverName: payload.receiverName || '',
        reserveDT: payload.reserveDT,
        status: 'accepted', result, updatedAt: admin.firestore.FieldValue.serverTimestamp() };
      await admin.firestore().collection('scheduledMessages').doc(requestNum).set(record);
      await saveMessageLog(requestNum, { ...record, type: payload.channel, createdAt: admin.firestore.FieldValue.serverTimestamp() });
      accepted.push({ requestNum, result });
    } catch (error) {
      await saveMessageLog(requestNum, { uid: request.auth.uid, bookingId, status: 'failed', errorCode: error.code || null, errorMessage: error.message || String(error) });
      throw new HttpsError('internal', '자동발송 예약 접수에 실패했습니다.', { code: error.code || null });
    }
  }
  return { ok: true, status: 'accepted', count: accepted.length, accepted };
});

exports.cancelAssifitMessage = onCall(messagingOptions, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', '로그인이 필요합니다.');
  const requestNum = String(request.data?.requestNum || '');
  const channel = String(request.data?.channel || 'LMS').toUpperCase();
  if (!/^[A-Za-z0-9_-]{1,36}$/.test(requestNum)) throw new HttpsError('invalid-argument', '요청번호 형식이 올바르지 않습니다.');
  try {
    const result = await cancelPopbill(channel, requestNum);
    await saveMessageLog(requestNum, { uid: request.auth.uid, status: 'cancelled', result });
    // 예약발송 추적 문서도 지워야 같은 bookingId를 다시 접수할 때 이미 취소된 건을 또 취소하려 하지 않는다.
    const tracked = await admin.firestore().collection('scheduledMessages')
      .where('uid', '==', request.auth.uid).where('requestNum', '==', requestNum).get();
    for (const doc of tracked.docs) await doc.ref.delete();
    return { ok: true, result };
  } catch (error) {
    throw new HttpsError('internal', '예약발송 취소에 실패했습니다.', { code: error.code || null });
  }
});

/* ------------------------------------------------------------------
 * 발송 결과 조회 — 팝빌 실제 상태(발송 완료·실패·대기·취소·미확인)
 *  - getAssifitMessageStatuses: 로그인한 uid의 messageLogs/scheduledMessages 와
 *    클라이언트가 넘긴 본인 요청번호(prefix asf_<uid8>_ 검증 또는 내 문서에 존재)를
 *    iwinv /v1/status 로 조회해 delivery* 필드를 안전하게 반영하고 내역 목록을 돌려준다.
 *  - 기존 status(accepted/cancelled) 필드는 건드리지 않고 deliveryStatus 로 결과를 남긴다.
 * ------------------------------------------------------------------ */
const MSG_STATUS_RECHECK_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;
const MSG_STATUS_MAX_ITEMS = 30;

function isoFromAny(value) {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (typeof value.toDate === 'function') return value.toDate().toISOString();
  return null;
}
function timeMsOf(value) {
  if (!value) return 0;
  if (typeof value === 'string') return Date.parse(value) || 0;
  if (typeof value.toDate === 'function') return value.toDate().getTime();
  if (typeof value.toMillis === 'function') return value.toMillis();
  return 0;
}
function sanitizeRequestNum(v) {
  const s = String(v || '').trim();
  return /^[A-Za-z0-9_-]{1,36}$/.test(s) ? s : '';
}
function sanitizeReceiptNum(v) {
  const s = String(v || '').replace(/\D/g, '').slice(0, 18);
  return s || '';
}
function statusChannel(v) {
  const c = String(v || '').toUpperCase();
  if (c === 'ATA') return 'ATA';
  if (c === 'SMS') return 'SMS';
  return 'LMS';
}
function logReserveToIso(reserveDT) {
  const s = String(reserveDT || '').replace(/\D/g, '');
  if (s.length < 12) return '';
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}T${s.slice(8, 10)}:${s.slice(10, 12)}:${s.slice(12, 14) || '00'}+09:00`;
}

exports.getAssifitMessageStatuses = onCall(messagingOptions, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', '로그인이 필요합니다.');
  const uid = request.auth.uid;
  const db = admin.firestore();
  const ownPrefix = `asf_${uid.slice(0, 8)}_`;
  const [logSnap, schedSnap] = await Promise.all([
    db.collection('messageLogs').where('uid', '==', uid).limit(200).get(),
    db.collection('scheduledMessages').where('uid', '==', uid).limit(200).get(),
  ]);
  const logDocs = logSnap.docs.map((doc) => ({ doc, ...(doc.data() || {}) }));
  const schedDocs = schedSnap.docs.map((doc) => ({ doc, ...(doc.data() || {}) }));
  const logByRequest = new Map();
  const logByReceipt = new Map();
  for (const d of logDocs) {
    const rn = sanitizeRequestNum(d.requestNum || d.id);
    if (rn) logByRequest.set(rn, d);
    const rc = sanitizeReceiptNum(d.result && d.result.receiptNum);
    if (rc) logByReceipt.set(rc, d);
  }
  const schedByRequest = new Map();
  for (const d of schedDocs) {
    const rn = sanitizeRequestNum(d.requestNum || d.id);
    if (rn) schedByRequest.set(rn, d);
  }

  // 1) 조회 항목: 최근 3일 내 기록·아직 결과가 없는 내 발송 기록 + 클라이언트가 넘긴 본인 요청번호
  const candidates = new Map();
  const pushCandidate = (channel, requestNum, receiptNum, date) => {
    const rn = sanitizeRequestNum(requestNum);
    const rc = sanitizeReceiptNum(receiptNum);
    if (!rn && !rc) return;
    const key = rn || `rc:${rc}`;
    if (candidates.has(key) || candidates.size >= MSG_STATUS_MAX_ITEMS) return;
    candidates.set(key, { channel: statusChannel(channel), requestNum: rn, receiptNum: rc, date: date || '' });
  };
  const nowMs = Date.now();
  const orderedLogs = logDocs.slice().sort((a, b) => {
    const byReserve = String(b.reserveDT || '').localeCompare(String(a.reserveDT || ''));
    return byReserve !== 0 ? byReserve : timeMsOf(b.createdAt) - timeMsOf(a.createdAt);
  });
  for (const d of orderedLogs) {
    if (candidates.size >= MSG_STATUS_MAX_ITEMS) break;
    const rn = sanitizeRequestNum(d.requestNum || d.id);
    const rc = sanitizeReceiptNum(d.result && d.result.receiptNum);
    const reserveIso = logReserveToIso(d.reserveDT);
    const reserveMs = reserveIso ? Date.parse(reserveIso) : 0;
    const recent = Boolean(reserveMs) && (nowMs - reserveMs) <= MSG_STATUS_RECHECK_WINDOW_MS;
    const needsCheck = d.status === 'accepted' && !['sent', 'failed', 'canceled'].includes(String(d.deliveryStatus || ''));
    if (!recent && !needsCheck) continue;
    pushCandidate(d.channel || d.type, rn, rc, String(d.reserveDT || '').slice(0, 8));
  }
  const clientItems = Array.isArray(request.data && request.data.items) ? request.data.items.slice(0, 60) : [];
  for (const raw of clientItems) {
    const rn = sanitizeRequestNum(raw && raw.requestNum);
    const rc = sanitizeReceiptNum(raw && raw.receiptNum);
    const known = (rn && logByRequest.get(rn)) || (rc && logByReceipt.get(rc)) || null;
    // 내 요청번호(prefix)가 아니고 내 발송 문서에도 없는 항목은 조회하지 않는다.
    if (!known && !(rn && rn.startsWith(ownPrefix))) continue;
    const channel = (raw && raw.channel) || (known && (known.channel || known.type)) || 'LMS';
    const date = (raw && raw.date) || (known && String(known.reserveDT || '').slice(0, 8)) || '';
    pushCandidate(channel, rn || (known && known.requestNum), rc || (known && known.result && known.result.receiptNum), date);
  }

  let queried = { items: [] };
  if (candidates.size) {
    try {
      queried = await callRelay('/v1/status', { ...relayCredentials(), items: Array.from(candidates.values()) });
    } catch (error) {
      throw new HttpsError('internal', '팝빌 발송 결과를 조회하지 못했습니다.', { code: error.code || null });
    }
  }
  const results = Array.isArray(queried && queried.items) ? queried.items : [];
  const checkedAt = new Date().toISOString();
  const batch = db.batch();
  const touched = new Set();
  for (const it of results) {
    const rn = sanitizeRequestNum(it.requestNum);
    const rc = sanitizeReceiptNum(it.receiptNum);
    const logDoc = (rn && logByRequest.get(rn)) || (rc && logByReceipt.get(rc)) || null;
    const schedDoc = rn ? schedByRequest.get(rn) : null;
    if (!logDoc && !schedDoc) continue;
    const deliveryStatus = ['sent', 'failed', 'scheduled', 'canceled', 'not_found'].includes(String(it.status)) ? String(it.status) : 'unknown';
    const values = {
      deliveryStatus,
      deliveryReason: it.reason ? String(it.reason).slice(0, 200) : null,
      deliveryState: it.state == null ? null : Number(it.state),
      deliveryResult: it.result == null ? null : Number(it.result),
      deliverySendDT: it.sendDT ? String(it.sendDT).slice(0, 14) : null,
      deliveryResultDT: it.resultDT ? String(it.resultDT).slice(0, 14) : null,
      deliveryReceiptNum: rc || null,
      deliveryRequestNum: rn || null,
      altSent: it.altSent === true,
      deliveryCheckedAt: checkedAt,
    };
    for (const target of [logDoc, schedDoc]) {
      if (!target || touched.has(target.doc.ref.path)) continue;
      touched.add(target.doc.ref.path);
      batch.set(target.doc.ref, values, { merge: true });
      Object.assign(target, values);
    }
  }
  if (touched.size) await batch.commit();

  const logs = orderedLogs.map((d) => ({
    id: d.id,
    requestNum: sanitizeRequestNum(d.requestNum || d.id),
    channel: statusChannel(d.channel || d.type),
    receiptNum: sanitizeReceiptNum(d.result && d.result.receiptNum) || d.deliveryReceiptNum || '',
    status: d.status || null,
    receiver: d.receiver || null,
    receiverName: d.receiverName || null,
    reserveDT: d.reserveDT || null,
    bookingId: d.bookingId || null,
    ruleIndex: d.ruleIndex == null ? null : d.ruleIndex,
    deliveryStatus: d.deliveryStatus || null,
    deliveryReason: d.deliveryReason || null,
    deliveryState: d.deliveryState == null ? null : d.deliveryState,
    deliveryResult: d.deliveryResult == null ? null : d.deliveryResult,
    deliverySendDT: d.deliverySendDT || null,
    deliveryResultDT: d.deliveryResultDT || null,
    altSent: d.altSent === true,
    deliveryCheckedAt: d.deliveryCheckedAt || null,
    cancelReason: d.cancelReason || null,
    errorMessage: d.errorMessage || null,
    createdAt: isoFromAny(d.createdAt),
  }));

  return { ok: true, checkedAt, requested: results.length, items: results, logs };
});

/* ------------------------------------------------------------------
 * 알림톡 템플릿 — 승인 완료 목록(팝빌 중계서버 경유) · 승인 신청(어시핏 내부 접수)
 *  - listAssifitAlimtalkTemplates: 팝빌 KakaoService.listATSTemplate 을 iwinv 중계서버(/v1/templates)로 호출해 승인 템플릿을 돌려준다.
 *  - requestAssifitAlimtalkTemplate: 새 알림톡 승인 신청을 shops/{uid}/alimtalkRequests 에 status='pending_review' 로 저장한다.
 *  - listAssifitAlimtalkRequests: 내가 신청한 알림톡 템플릿 목록(심사중·승인·반려)을 돌려준다.
 * ------------------------------------------------------------------ */
const ALIMTALK_REQUEST_COLLECTION = 'alimtalkRequests';
const ALIMTALK_REQUEST_PENDING_LIMIT = 20;

function alimtalkRequestRef(uid) {
  return admin.firestore().collection('shops').doc(uid).collection(ALIMTALK_REQUEST_COLLECTION);
}

function normalizeAlimtalkTemplate(t) {
  const src = t && typeof t === 'object' ? t : {};
  return {
    templateCode: String(src.templateCode || '').slice(0, 20),
    templateName: String(src.templateName || '').slice(0, 200),
    template: String(src.template || '').slice(0, 1300),
    plusFriendID: String(src.plusFriendID || '').slice(0, 30),
    state: String(src.state == null ? '' : src.state).slice(0, 2),
    stateDT: String(src.stateDT || '').slice(0, 14),
    secureYN: src.secureYN === true,
    emphasizeTitle: String(src.emphasizeTitle || '').slice(0, 50),
    emphasizeSubtitle: String(src.emphasizeSubtitle || '').slice(0, 50),
    btns: Array.isArray(src.btns) ? src.btns.slice(0, 5).map((b) => ({
      n: String((b && b.n) || '').slice(0, 14), t: String((b && b.t) || '').slice(0, 2),
      u1: String((b && b.u1) || '').slice(0, 1000), u2: String((b && b.u2) || '').slice(0, 1000),
    })) : [],
  };
}

function alimtalkRequestFromDoc(doc) {
  const v = doc.data() || {};
  let created = v.createdAt || null;
  if (created && typeof created.toDate === 'function') created = created.toDate().toISOString();
  return {
    id: doc.id,
    plusFriendID: String(v.plusFriendID || ''),
    templateName: String(v.templateName || ''),
    category: String(v.category || ''),
    type: String(v.type || ''),
    content: String(v.content || ''),
    secureYN: v.secureYN === true,
    status: String(v.status || 'pending_review'),
    createdAt: typeof created === 'string' ? created : null,
  };
}

exports.listAssifitAlimtalkTemplates = onCall(messagingOptions, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', '로그인이 필요합니다.');
  try {
    const result = await callRelay('/v1/templates', { ...relayCredentials() });
    const templates = (Array.isArray(result && result.templates) ? result.templates : [])
      .map(normalizeAlimtalkTemplate)
      .filter((t) => t.templateCode && (t.state === '3' || t.state === ''));
    return { ok: true, templates, fetchedAt: new Date().toISOString() };
  } catch (error) {
    throw new HttpsError('internal', '승인된 알림톡 템플릿을 불러오지 못했습니다.', { code: error.code || null });
  }
});

exports.listAssifitAlimtalkRequests = onCall({ region: 'asia-northeast3' }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', '로그인이 필요합니다.');
  const snap = await alimtalkRequestRef(request.auth.uid).orderBy('createdAt', 'desc').limit(50).get();
  return { ok: true, requests: snap.docs.map(alimtalkRequestFromDoc) };
});

exports.requestAssifitAlimtalkTemplate = onCall({ region: 'asia-northeast3' }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', '로그인이 필요합니다.');
  const data = request.data || {};
  const plusFriendID = String(data.plusFriendID || '').trim();
  const templateName = String(data.templateName || '').trim();
  const category = String(data.category || '예약').trim().slice(0, 40) || '예약';
  const type = String(data.type || '텍스트').trim().slice(0, 20) || '텍스트';
  const content = String(data.content || '').trim();
  const secureYN = data.secureYN === true;
  if (!plusFriendID || plusFriendID.length > 30 || /\s/.test(plusFriendID)) {
    throw new HttpsError('invalid-argument', '발신 채널(검색용 아이디)을 확인해 주세요.');
  }
  if (!templateName || templateName.length > 100) {
    throw new HttpsError('invalid-argument', '템플릿 제목은 1~100자로 입력해 주세요.');
  }
  if (!content || content.length > 1000) {
    throw new HttpsError('invalid-argument', '발송 문구는 1~1,000자로 입력해 주세요.');
  }
  // 변수는 #{변수명} 형식만 허용한다.
  const brokenVar = content.match(/#\{(?![^{}\s]{1,20}\})/);
  if (brokenVar) {
    throw new HttpsError('invalid-argument', '변수는 #{변수명} 형식으로 입력해 주세요.');
  }
  const ref = alimtalkRequestRef(request.auth.uid);
  const pending = await ref.where('status', '==', 'pending_review').limit(ALIMTALK_REQUEST_PENDING_LIMIT).get();
  if (pending.size >= ALIMTALK_REQUEST_PENDING_LIMIT) {
    throw new HttpsError('resource-exhausted', '심사중인 신청이 너무 많아요. 승인·반려 결과를 확인한 뒤 다시 신청해 주세요.');
  }
  const record = {
    uid: request.auth.uid,
    plusFriendID,
    templateName,
    category,
    type,
    content,
    secureYN,
    status: 'pending_review',
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  };
  const doc = await ref.add(record);
  return {
    ok: true,
    request: {
      id: doc.id, plusFriendID, templateName, category, type, content, secureYN,
      status: 'pending_review', createdAt: new Date().toISOString(),
    },
  };
});

const PURCHASE_ADMIN_EMAIL = 'makeupsuri0308@gmail.com';
const PURCHASE_COLLECTION = 'assifitPurchaseCodes';

/* ------------------------------------------------------------------
 * 등급(베이직·스탠다드·프리미엄·맥스) · 운영자 계정
 *  - 베이직은 한 번 구매(기간 없음), 스탠다드·프리미엄·맥스는 월 구독(시작일·만료일).
 *  - 운영자는 관리자 이메일(PURCHASE_ADMIN_EMAIL)과 assifitOperators 컬렉션에 등록된 이메일.
 * ------------------------------------------------------------------ */
const OPERATOR_COLLECTION = 'assifitOperators';
const PLAN_COLLECTION = 'assifitPlans';
const TIERS = ['basic', 'standard', 'premium', 'max'];
const TIER_LABELS = { basic: '베이직', standard: '스탠다드', premium: '프리미엄', max: '맥스', operator: '운영자' };
const TIER_RANK = { basic: 1, standard: 2, premium: 3, max: 4 };
const MONTHLY_TIERS = ['standard', 'premium', 'max'];
const PERIOD_MONTHS = { '1': 1, '3': 3, '6': 6, '12': 12 };
const DEFAULT_PLAN_PRICES = { standard: 4900, premium: 9900, max: 19900 };
/* 지금 판매 중인 월 구독: 스탠다드(월 4,900원)만 오픈. 프리미엄·맥스는 사진 서버 저장 기능 준비 후 오픈 예정. */
const PLAN_OPEN_FOR_SALE = { standard: true, premium: false, max: false };
const PLAN_NOTES = {
  standard: '내 예약·설정 서랍 포함 · 사진은 기기 저장',
  premium: '사진 서버 저장 10GB · 오픈 예정',
  max: '사진 서버 저장 30GB · 오픈 예정',
};
const DAY_MS = 24 * 60 * 60 * 1000;

function normalizeTier(value) {
  const tier = String(value || '').trim().toLowerCase();
  return TIERS.includes(tier) ? tier : 'basic';
}
function tierRankOf(value) { return TIER_RANK[normalizeTier(value)] || 1; }
function tierIsMonthly(value) { return MONTHLY_TIERS.includes(normalizeTier(value)); }
function entitlementIsVip(data) {
  return (data && data.isVip === true) || String((data && data.tier) || '').toLowerCase() === 'vip';
}
function entitlementTier(data) {
  if (!data) return 'basic';
  const tier = String(data.tier || '').trim().toLowerCase();
  return TIERS.includes(tier) ? tier : 'basic';
}
function addMonthsFrom(date, months) {
  const base = new Date(date.getTime());
  const day = base.getDate();
  base.setDate(1);
  base.setMonth(base.getMonth() + months);
  const last = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  base.setDate(Math.min(day, last));
  return base;
}
function seoulDateOf(value) {
  const millis = millisOf(value);
  if (!millis) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(millis)).reduce((acc, part) => ({ ...acc, [part.type]: part.value }), {});
  return `${parts.year}.${parts.month}.${parts.day}`;
}
function entitlementStartMillis(data) {
  if (!data) return 0;
  return millisOf(data.startedAt) || millisOf(data.paidAt) || millisOf(data.grantedAt) || millisOf(data.createdAt);
}
function entitlementExpireMillis(data) {
  if (!data) return null;
  if (data.lifetime === true) return null;
  const expires = millisOf(data.expiresAt);
  return expires || null;
}
function daysLeftFrom(millis) {
  if (!millis) return null;
  return Math.ceil((millis - Date.now()) / DAY_MS);
}
async function isOperatorEmail(emailValue) {
  const email = String(emailValue || '').trim().toLowerCase();
  if (!email) return false;
  if (email === PURCHASE_ADMIN_EMAIL) return true;
  try {
    const snap = await admin.firestore().collection(OPERATOR_COLLECTION).doc(email).get();
    return snap.exists && (snap.data() || {}).active !== false;
  } catch (error) {
    console.error('operator lookup failed', error);
    return false;
  }
}
async function isOperatorRequest(request) {
  const email = String(request?.auth?.token?.email || '').toLowerCase();
  if (!request?.auth || !email) return false;
  return isOperatorEmail(email);
}
async function requireOperator(request) {
  if (!(await isOperatorRequest(request))) throw new HttpsError('permission-denied', '운영자 계정만 사용할 수 있습니다.');
  return String(request.auth.token.email || '').toLowerCase();
}
function accountInfoFor({ uid, email, name, data, operator }) {
  const tier = operator ? 'operator' : entitlementTier(data);
  const active = operator || Boolean(data && data.active === true);
  const monthly = !operator && tierIsMonthly(tier);
  const startMillis = entitlementStartMillis(data);
  const expireMillis = operator || !monthly ? null : entitlementExpireMillis(data);
  const daysLeft = operator || !monthly ? null : daysLeftFrom(expireMillis);
  const expired = Boolean(active && monthly && expireMillis && expireMillis <= Date.now());
  return {
    ok: true,
    uid,
    email: email || null,
    name: name || (data && data.name) || null,
    isOperator: Boolean(operator),
    active,
    tier,
    tierLabel: TIER_LABELS[tier] || TIER_LABELS.basic,
    monthly,
    source: operator ? 'operator' : (data && data.source) || null,
    isVip: entitlementIsVip(data),
    startedAt: seoulDateOf(startMillis),
    expiresAt: monthly ? seoulDateOf(expireMillis) : '',
    daysLeft,
    lifetime: Boolean(data && data.lifetime === true),
    expired,
    firstUsedAt: Boolean(data && data.firstUsedAt),
    referralCode: (data && data.referralCode) || '',
  };
}
function hashValue(value) {
  return crypto.createHash('sha256').update(String(value || '').trim().toLowerCase()).digest('hex');
}
async function requirePurchaseAdmin(request) {
  const email = String(request.auth?.token?.email || '').toLowerCase();
  if (!request.auth || !email) throw new HttpsError('unauthenticated', '로그인이 필요합니다.');
  if (email === PURCHASE_ADMIN_EMAIL) return email;
  if (await isOperatorEmail(email)) return email;
  throw new HttpsError('permission-denied', '운영자 계정만 사용할 수 있습니다.');
}
function normalizePurchaseCode(value) {
  return String(value || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 64);
}
function randomPurchaseCode() {
  return crypto.randomBytes(9).toString('hex').toUpperCase().match(/.{1,6}/g).join('-');
}
exports.generateAssifitPurchaseCodes = onCall({ region: 'asia-northeast3' }, async (request) => {
  await requirePurchaseAdmin(request);
  const count = Math.min(100, Math.max(1, Number(request.data?.count || 1)));
  const maxDeviceChanges = Math.min(5, Math.max(0, Number(request.data?.maxDeviceChanges ?? 1)));
  const isVipReferral = request.data?.isVipReferral === true;
  const tier = normalizeTier(request.data?.tier);
  const monthsRaw = String(request.data?.months || '').trim().toLowerCase();
  let months = '';
  if (tierIsMonthly(tier)) {
    if (monthsRaw !== 'lifetime' && !PERIOD_MONTHS[monthsRaw]) {
      throw new HttpsError('invalid-argument', '이용 기간을 1개월·3개월·6개월·12개월·평생 중에서 골라 주세요.');
    }
    months = monthsRaw === 'lifetime' ? 'lifetime' : monthsRaw;
  } else if (monthsRaw && monthsRaw !== 'none') {
    throw new HttpsError('invalid-argument', '베이직은 이용 기간 없이 발급됩니다.');
  }
  const customReferralCode = String(request.data?.customReferralCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  const recipientName = String(request.data?.recipientName || '').trim().slice(0, 100);
  if (customReferralCode) {
    if (customReferralCode.length < 2) throw new HttpsError('invalid-argument', '초대코드는 영문·숫자 2자 이상으로 입력해 주세요.');
    if (count > 1) throw new HttpsError('invalid-argument', '전용 초대코드는 선물코드 1개를 만들 때만 지정할 수 있습니다. 수량을 1로 맞춰 주세요.');
    const owned = await admin.firestore().collection('assifitReferralCodes').doc(customReferralCode).get();
    if (owned.exists) throw new HttpsError('already-exists', '이미 사용 중인 초대코드입니다. 다른 코드를 정해 주세요.');
  }
  const batch = admin.firestore().batch();
  const codes = [];
  for (let i = 0; i < count; i += 1) {
    const code = randomPurchaseCode();
    codes.push(code);
    batch.set(admin.firestore().collection(PURCHASE_COLLECTION).doc(code), {
      code, deviceHash: null, contactHash: null, devices: [], maxDevices: 2,
      changesUsed: 0, maxDeviceChanges, active: true, recipientName, memo: '',
      isVipReferral, customReferralCode: customReferralCode || null,
      tier, months,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
  }
  await batch.commit();
  return { ok: true, codes, isVipReferral, customReferralCode: customReferralCode || null, tier, months };
});
exports.redeemAssifitPurchaseCode = onCall({ region: 'asia-northeast3' }, async (request) => {
  const code = normalizePurchaseCode(request.data?.code);
  const deviceHash = hashValue(request.data?.deviceId);
  const contactHash = hashValue(request.data?.contact);
  const moveDevice = request.data?.moveDevice === true;
  if (!code || !deviceHash) throw new HttpsError('invalid-argument', '구매 코드와 기기 정보가 필요합니다.');
  const ref = admin.firestore().collection(PURCHASE_COLLECTION).doc(code);
  const result = await admin.firestore().runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.data()?.active === false) throw new HttpsError('not-found', '구매 코드를 확인해 주세요.');
    const item = snap.data();
    let devices = Array.isArray(item.devices) ? item.devices.filter(x => x && x.hash) : [];
    if (!devices.length && item.deviceHash) devices = [{ hash: item.deviceHash, contactHash: item.contactHash || null }];
    const maxDevices = Math.min(2, Math.max(1, Number(item.maxDevices || 2)));
    const existingIndex = devices.findIndex(x => x.hash === deviceHash);
    if (existingIndex >= 0) return { status: 'already-active', deviceCount: devices.length, maxDevices, changesUsed: Number(item.changesUsed || 0), maxDeviceChanges: Number(item.maxDeviceChanges || 1) };
    if (devices.length < maxDevices && !moveDevice) {
      devices.push({ hash: deviceHash, contactHash: contactHash || null, addedAt: Date.now() });
      tx.update(ref, { devices, maxDevices, deviceHash: devices[0]?.hash || null, contactHash: devices[0]?.contactHash || null, lastUsedAt: admin.firestore.FieldValue.serverTimestamp() });
      return { status: devices.length === 1 ? 'activated' : 'device-added', deviceCount: devices.length, maxDevices, changesUsed: Number(item.changesUsed || 0), maxDeviceChanges: Number(item.maxDeviceChanges || 1) };
    }
    const used = Number(item.changesUsed || 0), max = Number(item.maxDeviceChanges || 1);
    if (!moveDevice || !contactHash) throw new HttpsError('already-exists', '이 코드는 이미 2대의 기기에 등록되어 있습니다. 새 기기 변경을 이용해 주세요.');
    const replaceIndex = devices.findIndex(x => x.contactHash && x.contactHash === contactHash);
    if (replaceIndex < 0) throw new HttpsError('already-exists', '등록된 연락처와 일치하지 않습니다. 기기 변경 정보를 확인해 주세요.');
    if (used >= max) throw new HttpsError('failed-precondition', '기기 변경 가능 횟수를 모두 사용했습니다. 관리자에게 문의해 주세요.');
    devices[replaceIndex] = { hash: deviceHash, contactHash, addedAt: Date.now() };
    tx.update(ref, { devices, maxDevices, deviceHash: devices[0]?.hash || null, contactHash: devices[0]?.contactHash || null, changesUsed: used + 1, lastUsedAt: admin.firestore.FieldValue.serverTimestamp() });
    return { status: 'moved', deviceCount: devices.length, maxDevices, changesUsed: used + 1, maxDeviceChanges: max };
  });
  return { ok: true, ...result };
});
const BASIC_SHARED_COLLECTION = 'assifitBasicShared';
async function assertBasicCodeDevice(code, deviceHash) {
  const codeRef = admin.firestore().collection(PURCHASE_COLLECTION).doc(code);
  const codeSnap = await codeRef.get();
  if (!codeSnap.exists || codeSnap.data()?.active === false) throw new HttpsError('not-found', '구매 코드를 확인해 주세요.');
  const item = codeSnap.data();
  const devices = Array.isArray(item.devices) ? item.devices : (item.deviceHash ? [{ hash: item.deviceHash }] : []);
  if (!devices.some(x => x?.hash === deviceHash)) throw new HttpsError('permission-denied', '이 기기는 구매 코드에 등록되어 있지 않습니다.');
  return codeSnap;
}
exports.getAssifitBasicSharedState = onCall({ region: 'asia-northeast3' }, async (request) => {
  const code = normalizePurchaseCode(request.data?.code), deviceHash = hashValue(request.data?.deviceId);
  if (!code || !deviceHash) throw new HttpsError('invalid-argument', '구매 코드와 기기 정보가 필요합니다.');
  await assertBasicCodeDevice(code, deviceHash);
  const snap = await admin.firestore().collection(BASIC_SHARED_COLLECTION).doc(hashValue(code)).get();
  return { ok: true, state: snap.exists ? (snap.data()?.state || {}) : {}, updatedAt: snap.exists ? (snap.data()?.updatedAt || null) : null };
});
exports.setAssifitBasicSharedState = onCall({ region: 'asia-northeast3' }, async (request) => {
  const code = normalizePurchaseCode(request.data?.code), deviceHash = hashValue(request.data?.deviceId);
  if (!code || !deviceHash) throw new HttpsError('invalid-argument', '구매 코드와 기기 정보가 필요합니다.');
  await assertBasicCodeDevice(code, deviceHash);
  const state = request.data?.state && typeof request.data.state === 'object' ? request.data.state : {};
  const raw = JSON.stringify(state);
  if (raw.length > 450000) throw new HttpsError('resource-exhausted', '베이직 공유 설정이 너무 큽니다. 사진이나 파일은 저장할 수 없습니다.');
  const clean = { palette: state.palette || null, combinations: state.combinations || null, browSettings: state.browSettings || null, lipSettings: state.lipSettings || null };
  await admin.firestore().collection(BASIC_SHARED_COLLECTION).doc(hashValue(code)).set({
    state: clean, updatedAt: admin.firestore.FieldValue.serverTimestamp()
  }, { merge: true });
  return { ok: true };
});
exports.listAssifitPurchaseCodes = onCall({ region: 'asia-northeast3' }, async (request) => {
  await requirePurchaseAdmin(request);
  const snap = await admin.firestore().collection(PURCHASE_COLLECTION).orderBy('createdAt', 'desc').limit(200).get();
  return { ok: true, items: snap.docs.map(doc => ({ id: doc.id, ...doc.data(), deviceCount: Array.isArray(doc.data().devices) ? doc.data().devices.length : (doc.data().deviceHash ? 1 : 0), maxDevices: Number(doc.data().maxDevices || 2), createdAt: doc.data().createdAt?.toDate?.()?.toISOString() || null })) };
});
exports.resetAssifitPurchaseDevice = onCall({ region: 'asia-northeast3' }, async (request) => {
  await requirePurchaseAdmin(request);
  const code = normalizePurchaseCode(request.data?.code);
  if (!code) throw new HttpsError('invalid-argument', '구매 코드가 필요합니다.');
  await admin.firestore().collection(PURCHASE_COLLECTION).doc(code).update({ deviceHash: null, contactHash: null, devices: [], lastResetAt: admin.firestore.FieldValue.serverTimestamp() });
  return { ok: true };
});
exports.updateAssifitPurchaseCodeNote = onCall({ region: 'asia-northeast3' }, async (request) => {
  const who = await requirePurchaseAdmin(request);
  const code = normalizePurchaseCode(request.data?.code);
  if (!code) throw new HttpsError('invalid-argument', '구매 코드가 필요합니다.');
  const db = admin.firestore();
  const codeRef = db.collection(PURCHASE_COLLECTION).doc(code);
  const codeSnap = await codeRef.get();
  if (!codeSnap.exists) throw new HttpsError('not-found', '구매 코드를 찾을 수 없습니다.');
  const existing = codeSnap.data() || {};
  const recipientName = String(request.data?.recipientName || '').trim().slice(0, 100);
  const memo = String(request.data?.memo || '').trim().slice(0, 500);
  const patch = { recipientName, memo, updatedAt: admin.firestore.FieldValue.serverTimestamp() };
  if (request.data?.isVipReferral !== undefined) patch.isVipReferral = request.data.isVipReferral === true;
  if (request.data?.customReferralCode !== undefined) {
    const customReferralCode = String(request.data.customReferralCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    if (customReferralCode) {
      const owned = await db.collection('assifitReferralCodes').doc(customReferralCode).get();
      const owner = owned.exists ? (owned.data() || {}).uid : null;
      const redeemedBy = existing.redeemedByUid || null;
      if (owned.exists && owner && redeemedBy && owner !== redeemedBy) {
        throw new HttpsError('already-exists', '이미 다른 계정이 쓰는 초대코드입니다.');
      }
    }
    patch.customReferralCode = customReferralCode || null;
  }

  /* 등급·이용 기간 변경(선택) — 코드 문서와, 이미 이 코드를 등록한 사용자 계정을 함께 맞춘다. */
  const hasTier = request.data?.tier !== undefined && request.data?.tier !== null && String(request.data.tier).trim() !== '';
  const hasMonths = request.data?.months !== undefined && request.data?.months !== null && String(request.data.months).trim() !== '';
  let nextTier = null;
  let nextMonths = null;
  if (hasTier || hasMonths) {
    if (hasTier) {
      const tierRaw = String(request.data.tier).trim().toLowerCase();
      if (!TIERS.includes(tierRaw)) throw new HttpsError('invalid-argument', '등급을 베이직·스탠다드·프리미엄·맥스 중에서 골라 주세요.');
      nextTier = normalizeTier(tierRaw);
    } else {
      nextTier = normalizeTier(existing.tier);
    }
    if (tierIsMonthly(nextTier)) {
      let monthsRaw;
      if (hasMonths) {
        monthsRaw = String(request.data.months).trim().toLowerCase();
      } else {
        const previous = String(existing.months || '').trim().toLowerCase();
        monthsRaw = (previous === 'lifetime' || PERIOD_MONTHS[previous]) ? previous : '1';
      }
      if (monthsRaw !== 'lifetime' && !PERIOD_MONTHS[monthsRaw]) {
        throw new HttpsError('invalid-argument', '이용 기간을 1개월·3개월·6개월·12개월·평생 중에서 골라 주세요.');
      }
      nextMonths = monthsRaw;
    } else {
      nextMonths = '';
    }
    if (hasTier) patch.tier = nextTier;
    patch.months = nextMonths;
  }

  const batch = db.batch();
  const updatedAccounts = [];
  if (hasTier || (hasMonths && tierIsMonthly(nextTier))) {
    const uidSet = new Set();
    if (existing.redeemedByUid) uidSet.add(String(existing.redeemedByUid));
    try {
      const linkedSnaps = await Promise.all([
        db.collection(BASIC_ENTITLEMENT_COLLECTION).where('giftCode', '==', code).limit(20).get(),
        db.collection(BASIC_ENTITLEMENT_COLLECTION).where('purchaseCode', '==', code).limit(20).get(),
      ]);
      linkedSnaps.forEach(snap => snap.docs.forEach(doc => uidSet.add(doc.id)));
    } catch (error) {
      console.error('linked account lookup failed', error);
    }
    const linkedUids = [...uidSet].filter(Boolean);
    if (linkedUids.length) {
      const entSnaps = await Promise.all(linkedUids.map(uid => db.collection(BASIC_ENTITLEMENT_COLLECTION).doc(uid).get()));
      const monthly = tierIsMonthly(nextTier);
      const lifetime = !monthly || nextMonths === 'lifetime';
      const months = monthly && !lifetime ? PERIOD_MONTHS[nextMonths] : null;
      entSnaps.forEach(snap => {
        const current = snap.exists ? (snap.data() || {}) : {};
        const sameTier = snap.exists && entitlementTier(current) === nextTier;
        const currentStart = entitlementStartMillis(current);
        const currentExpire = entitlementExpireMillis(current);
        const started = sameTier && currentStart ? new Date(currentStart) : new Date();
        const base = sameTier && currentExpire ? Math.max(Date.now(), currentExpire) : Date.now();
        const expires = lifetime ? null : addMonthsFrom(new Date(base), months || 1);
        const next = {
          active: true,
          uid: snap.id,
          tier: nextTier,
          lifetime,
          startedAt: admin.firestore.Timestamp.fromDate(started),
          expiresAt: expires ? admin.firestore.Timestamp.fromDate(expires) : null,
          tierUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
          tierUpdatedBy: who,
          giftMonths: lifetime ? 'lifetime' : String(months || ''),
        };
        if (!snap.exists) {
          next.source = 'gift';
          next.giftCode = code;
        }
        batch.set(snap.ref, next, { merge: true });
        updatedAccounts.push(snap.id);
      });
      if (existing.redeemedByUid) {
        patch.redeemedTier = nextTier;
        patch.redeemedMonths = monthly ? (lifetime ? 'lifetime' : String(months || '')) : '';
      }
    }
  }
  batch.update(codeRef, patch);
  await batch.commit();
  return { ok: true, tier: patch.tier ?? existing.tier ?? null, months: patch.months ?? existing.months ?? null, updatedAccounts };
});
exports.deleteAssifitPurchaseCode = onCall({ region: 'asia-northeast3' }, async (request) => {
  await requirePurchaseAdmin(request);
  const code = normalizePurchaseCode(request.data?.code);
  if (!code) throw new HttpsError('invalid-argument', '구매 코드가 필요합니다.');
  await admin.firestore().collection(PURCHASE_COLLECTION).doc(code).delete();
  return { ok: true };
});
exports.addAssifitDeviceChange = onCall({ region: 'asia-northeast3' }, async (request) => {
  await requirePurchaseAdmin(request);
  const code = normalizePurchaseCode(request.data?.code);
  if (!code) throw new HttpsError('invalid-argument', '구매 코드가 필요합니다.');
  await admin.firestore().collection(PURCHASE_COLLECTION).doc(code).update({ maxDeviceChanges: admin.firestore.FieldValue.increment(1) });
  return { ok: true };
});


function requireBasicAccount(request) {
  if (!request.auth?.uid) throw new HttpsError('unauthenticated', '이메일 로그인 후 이용해 주세요.');
  return request.auth.uid;
}
const BASIC_ENTITLEMENT_COLLECTION = 'assifitBasicEntitlements';
exports.getAssifitBasicEntitlement = onCall({ region: 'asia-northeast3' }, async (request) => {
  const uid = requireBasicAccount(request);
  const snap = await admin.firestore().collection(BASIC_ENTITLEMENT_COLLECTION).doc(uid).get();
  const data = snap.exists ? (snap.data() || {}) : {};
  const operator = await isOperatorRequest(request);
  return accountInfoFor({
    uid,
    email: String(request.auth?.token?.email || ''),
    name: String(request.auth?.token?.name || ''),
    data,
    operator,
  });
});
exports.getAssifitAccountInfo = onCall({ region: 'asia-northeast3' }, async (request) => {
  const uid = requireBasicAccount(request);
  const snap = await admin.firestore().collection(BASIC_ENTITLEMENT_COLLECTION).doc(uid).get();
  const data = snap.exists ? (snap.data() || {}) : {};
  const operator = await isOperatorRequest(request);
  const info = accountInfoFor({
    uid,
    email: String(request.auth?.token?.email || ''),
    name: String(request.auth?.token?.name || ''),
    data,
    operator,
  });
  if (!info.startedAt) info.startedAt = seoulDateOf(millisOf(request.auth?.token?.auth_time ? request.auth.token.auth_time * 1000 : 0));
  return info;
});
exports.redeemAssifitGiftCode = onCall({ region: 'asia-northeast3' }, async (request) => {
  const uid = requireBasicAccount(request), code = normalizePurchaseCode(request.data?.code);
  if (!code) throw new HttpsError('invalid-argument', '선물코드를 입력해 주세요.');
  if (await isOperatorRequest(request)) {
    return { active: true, status: 'operator', message: '운영자 계정은 이미 모든 기능을 사용할 수 있습니다.' };
  }
  const codeRef = admin.firestore().collection(PURCHASE_COLLECTION).doc(code);
  const entitlementRef = admin.firestore().collection(BASIC_ENTITLEMENT_COLLECTION).doc(uid);
  const accountName = String(request.auth?.token?.name || '').trim().slice(0, 60);
  const accountEmail = String(request.auth?.token?.email || '').trim().toLowerCase();
  const result = await admin.firestore().runTransaction(async tx => {
    const codeSnap = await tx.get(codeRef), entitlementSnap = await tx.get(entitlementRef);
    if (!codeSnap.exists || codeSnap.data()?.active !== true) throw new HttpsError('not-found', '유효하지 않거나 이미 사용된 선물코드입니다.');
    const gift = codeSnap.data() || {};
    const giftTier = normalizeTier(gift.tier);
    const giftMonthsRaw = String(gift.months || '').trim().toLowerCase();
    const lifetime = tierIsMonthly(giftTier) && giftMonthsRaw === 'lifetime';
    const months = tierIsMonthly(giftTier) ? (lifetime ? null : (PERIOD_MONTHS[giftMonthsRaw] || 1)) : null;
    const current = entitlementSnap.exists ? (entitlementSnap.data() || {}) : null;
    const currentTier = entitlementTier(current);
    const currentExpire = entitlementExpireMillis(current);
    const currentUsable = Boolean(current && current.active === true)
      && (current.lifetime === true || !tierIsMonthly(currentTier) || !currentExpire || currentExpire > Date.now());
    const now = new Date();
    let started = now;
    let expires = lifetime ? null : (months ? addMonthsFrom(now, months) : null);
    let upgraded = false;
    if (currentUsable && current) {
      const sameTier = giftTier === currentTier;
      const higherTier = tierRankOf(giftTier) > tierRankOf(currentTier);
      if (!higherTier && !sameTier) {
        return { active: true, status: 'already-higher', tier: currentTier, message: '이미 ' + (TIER_LABELS[currentTier] || currentTier) + ' 등급을 사용 중입니다.' };
      }
      if (sameTier) {
        if (current.lifetime === true) {
          return { active: true, status: 'already-owned', tier: currentTier };
        }
        if (!tierIsMonthly(giftTier)) {
          return { active: true, status: 'already-owned', tier: currentTier };
        }
        if (!lifetime) {
          const currentStart = entitlementStartMillis(current);
          const base = Math.max(now.getTime(), currentExpire || 0);
          started = currentStart ? new Date(currentStart) : now;
          expires = addMonthsFrom(new Date(base), months);
        }
      } else {
        upgraded = true;
      }
    }
    const isVip = gift.isVipReferral === true || entitlementIsVip(current);
    tx.set(entitlementRef, {
      active: true, source: 'gift', giftCode: code, uid,
      tier: giftTier,
      isVip,
      lifetime,
      startedAt: admin.firestore.Timestamp.fromDate(started),
      expiresAt: expires ? admin.firestore.Timestamp.fromDate(expires) : null,
      name: (current && current.name) || accountName || null,
      email: (current && current.email) || accountEmail || null,
      grantedAt: (current && current.grantedAt) || admin.firestore.FieldValue.serverTimestamp(),
      tierUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
      tierUpdatedBy: 'gift',
      giftMonths: lifetime ? 'lifetime' : (months ? String(months) : ''),
    }, { merge: true });
    tx.update(codeRef, {
      active: false, redeemedByUid: uid, redeemedAt: admin.firestore.FieldValue.serverTimestamp(),
      redeemedTier: giftTier, redeemedMonths: lifetime ? 'lifetime' : (months ? String(months) : ''),
    });
    return {
      active: true, status: 'redeemed', isVip, tier: giftTier, upgraded,
      preferredCode: gift.customReferralCode || '',
      existingCode: (current ? current.referralCode : '') || '',
    };
  });
  if (result.status !== 'redeemed') return result;
  const entSnap = await entitlementRef.get();
  const ent = entSnap.exists ? (entSnap.data() || {}) : {};
  let referralCode = ent.referralCode || '';
  let fallbackFrom = null;
  const referralTier = entitlementIsVip(ent) ? 'vip' : 'standard';
  if (!referralCode) {
    const issued = await allocateReferralCode(uid, {
      tier: referralTier, preferredCode: result.preferredCode, email: accountEmail, name: accountName,
    });
    referralCode = issued.code;
    fallbackFrom = issued.fallbackFrom || null;
    await entitlementRef.set({ referralCode }, { merge: true });
  }
  return {
    active: true, status: 'redeemed', tier: result.tier, upgraded: Boolean(result.upgraded),
    isVip: entitlementIsVip(ent), referralCode, referralFallbackFrom: fallbackFrom,
  };
});

exports.getAssifitBasicSharedStateByUser = onCall({ region: 'asia-northeast3' }, async (request) => {
  const uid = requireBasicAccount(request);
  const ent = await admin.firestore().collection(BASIC_ENTITLEMENT_COLLECTION).doc(uid).get();
  if ((!ent.exists || ent.data()?.active !== true) && !(await isOperatorRequest(request))) throw new HttpsError('permission-denied', '베이직 이용권이 필요합니다.');
  const snap = await admin.firestore().collection(BASIC_SHARED_COLLECTION).doc(uid).get();
  return { ok: true, state: snap.exists ? (snap.data()?.state || {}) : {} };
});
exports.setAssifitBasicSharedStateByUser = onCall({ region: 'asia-northeast3' }, async (request) => {
  const uid = requireBasicAccount(request);
  const ent = await admin.firestore().collection(BASIC_ENTITLEMENT_COLLECTION).doc(uid).get();
  if ((!ent.exists || ent.data()?.active !== true) && !(await isOperatorRequest(request))) throw new HttpsError('permission-denied', '베이직 이용권이 필요합니다.');
  const state = request.data?.state && typeof request.data.state === 'object' ? request.data.state : {};
  if (JSON.stringify(state).length > 450000) throw new HttpsError('resource-exhausted', '공유 설정이 너무 큽니다.');
  await admin.firestore().collection(BASIC_SHARED_COLLECTION).doc(uid).set({state, uid, updatedAt: admin.firestore.FieldValue.serverTimestamp()}, {merge:true});
  return {ok:true};
});

exports.checkAssifitEmailAvailable = onCall({ region: 'asia-northeast3' }, async (request) => {
  const email = String(request.data?.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpsError('invalid-argument', '이메일 형식이 올바르지 않습니다.');
  try { await admin.auth().getUserByEmail(email); return { available: false }; }
  catch (error) { if (error.code === 'auth/user-not-found') return { available: true }; throw new HttpsError('internal', '이메일 확인에 실패했습니다.'); }
});

/* ------------------------------------------------------------------
 * assifit.com 고객상담 비공개 문의
 *  - submitAssifitInquiry : 로그인 없이 호출하는 공개 POST (서버에서 검증·스팸 제한)
 *  - listAssifitInquiries / updateAssifitInquiryStatus : 관리자 전용
 * Firestore 보안 규칙은 건드리지 않고 Admin SDK로만 기록합니다.
 * ------------------------------------------------------------------ */
const INQUIRY_COLLECTION = 'assifitInquiries';
const INQUIRY_LIMIT_COLLECTION = 'assifitInquiryLimits';
/* 게시판 분류 5종 — assifit-support.js / H8/operator-console.js 와 같은 키를 씁니다. */
const INQUIRY_CATEGORIES = ['account', 'usage', 'bug', 'feature', 'etc'];
const INQUIRY_ALLOWED_ORIGINS = [
  'https://assifit.com',
  'https://www.assifit.com',
  'https://hybfp7np45-sketch.github.io'
];
const inquiryMemoryHits = new Map();

function inquiryClientIp(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || req.ip || 'unknown';
}

function inquiryThrottleHit(ipHash) {
  const now = Date.now();
  const hits = (inquiryMemoryHits.get(ipHash) || []).filter(t => now - t < 10 * 60 * 1000);
  if (hits.length >= 3) return false;
  hits.push(now);
  inquiryMemoryHits.set(ipHash, hits);
  if (inquiryMemoryHits.size > 5000) inquiryMemoryHits.clear();
  return true;
}

exports.submitAssifitInquiry = onRequest(
  { region: 'asia-northeast3', cors: INQUIRY_ALLOWED_ORIGINS, maxInstances: 10 },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ ok: false, error: 'POST로 보내 주세요.' });
      return;
    }
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const clean = value => String(value == null ? '' : value).replace(/<[^>]*>/g, '').replace(/\u0000/g, '').trim();
    const title = clean(body.title).slice(0, 120);
    const content = clean(body.content).slice(0, 4000);
    const email = clean(body.email).toLowerCase().slice(0, 200);
    const rawCategory = clean(body.category).toLowerCase().slice(0, 20);
    const category = INQUIRY_CATEGORIES.includes(rawCategory) ? rawCategory : 'etc';
    const honeypot = clean(body.website);

    if (honeypot) { res.status(200).json({ ok: true }); return; }
    if (title.length < 2) { res.status(400).json({ ok: false, error: '문의 제목을 2자 이상 적어 주세요.' }); return; }
    if (content.length < 5) { res.status(400).json({ ok: false, error: '문의 내용을 5자 이상 적어 주세요.' }); return; }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { res.status(400).json({ ok: false, error: '이메일 형식이 올바르지 않습니다.' }); return; }

    const ip = inquiryClientIp(req);
    const ipHash = hashValue(ip);
    if (!inquiryThrottleHit(ipHash)) {
      res.status(429).json({ ok: false, error: '문의가 너무 잦습니다. 잠시 뒤 다시 시도해 주세요.' });
      return;
    }

    try {
      const db = admin.firestore();
      const limitRef = db.collection(INQUIRY_LIMIT_COLLECTION).doc(ipHash);
      const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());
      const allowed = await db.runTransaction(async tx => {
        const snap = await tx.get(limitRef);
        const data = snap.exists ? snap.data() : {};
        const count = data.dayKey === dayKey ? Number(data.count || 0) : 0;
        if (count >= 15) return false;
        tx.set(limitRef, {
          dayKey, count: count + 1, lastAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
        return true;
      });
      if (!allowed) {
        res.status(429).json({ ok: false, error: '오늘 문의 횟수를 넘었습니다. 이메일로 보내 주세요.' });
        return;
      }

      const ref = await db.collection(INQUIRY_COLLECTION).add({
        title,
        content,
        email: email || null,
        category,
        status: 'new',
        source: 'assifit.com',
        page: clean(body.page).slice(0, 300) || null,
        ipHash,
        userAgent: String(req.headers['user-agent'] || '').slice(0, 300),
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });
      res.status(200).json({ ok: true, id: ref.id });
    } catch (error) {
      console.error('submitAssifitInquiry failed', error);
      res.status(500).json({ ok: false, error: '문의를 저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.' });
    }
  }
);

exports.listAssifitInquiries = onCall({ region: 'asia-northeast3' }, async (request) => {
  await requirePurchaseAdmin(request);
  const limit = Math.min(200, Math.max(1, Number(request.data?.limit || 100)));
  const snap = await admin.firestore().collection(INQUIRY_COLLECTION)
    .orderBy('createdAt', 'desc').limit(limit).get();
  const items = snap.docs.map(doc => {
    const d = doc.data() || {};
    return {
      id: doc.id,
      title: d.title || '',
      content: d.content || '',
      email: d.email || '',
      category: INQUIRY_CATEGORIES.includes(d.category) ? d.category : 'etc',
      status: d.status || 'new',
      memo: d.memo || '',
      answer: d.answer || d.memo || '',
      answeredAt: d.answeredAt?.toDate?.()?.toISOString() || null,
      answeredBy: d.answeredBy || '',
      source: d.source || '',
      createdAt: d.createdAt?.toDate?.()?.toISOString() || null,
      resolvedAt: d.resolvedAt?.toDate?.()?.toISOString() || null
    };
  });
  return { ok: true, items, newCount: items.filter(x => x.status === 'new').length };
});

exports.updateAssifitInquiryStatus = onCall({ region: 'asia-northeast3' }, async (request) => {
  await requirePurchaseAdmin(request);
  const id = String(request.data?.id || '').trim();
  const status = String(request.data?.status || '').trim();
  if (!id || !/^[A-Za-z0-9]{6,40}$/.test(id)) throw new HttpsError('invalid-argument', '문의 번호가 올바르지 않습니다.');
  if (status !== 'new' && status !== 'resolved') throw new HttpsError('invalid-argument', '상태 값이 올바르지 않습니다.');
  const patch = { status, updatedAt: admin.firestore.FieldValue.serverTimestamp() };
  if (status === 'resolved') {
    patch.resolvedAt = admin.firestore.FieldValue.serverTimestamp();
    patch.resolvedBy = String(request.auth?.token?.email || '');
  } else {
    patch.resolvedAt = null;
    patch.resolvedBy = null;
  }
  /* 운영자 답변 — answer 필드가 오면 저장하고, 없으면 예전처럼 memo만 씁니다. */
  if (request.data?.answer !== undefined) {
    const answer = String(request.data.answer || '').trim().slice(0, 2000);
    patch.answer = answer || null;
    patch.answeredAt = answer ? admin.firestore.FieldValue.serverTimestamp() : null;
    patch.answeredBy = answer ? String(request.auth?.token?.email || '') : null;
  }
  if (request.data?.memo !== undefined) patch.memo = String(request.data.memo || '').trim().slice(0, 1000);
  await admin.firestore().collection(INQUIRY_COLLECTION).doc(id).update(patch);
  return { ok: true, id, status };
});
/* ------------------------------------------------------------------
 * 어시핏 베이직 · Paddle Billing 결제 + 웹훅 + 초대코드 + 정산
 *  - 기존 규칙(requireBasicAccount, requirePurchaseAdmin, 리전 asia-northeast3)을 그대로 쓴다.
 *  - 결제창은 승인 도메인(assifit.com)의 브리지 페이지 `/pay` 에서 열고, 앱은 그 주소로 이동한다.
 *  - 서버 시크릿은 Firebase Secret Manager에만 둔다.
 *      PADDLE_WEBHOOK_SECRET : Paddle Notifications 서명 검증(필수)
 *      PADDLE_API_KEY        : 서버에서 거래·구독 조회 검증(권장. 비어 있으면 웹훅만으로 활성화)
 *  - 예전 PortOne V2 결제 코드는 제거했다. gateway 없이 남아 있는 옛 pending 주문은 legacy 로 응답한다.
 * ------------------------------------------------------------------ */
const PADDLE_WEBHOOK_SECRET = defineSecret('PADDLE_WEBHOOK_SECRET');
const PADDLE_API_KEY = defineSecret('PADDLE_API_KEY');

const ASSIFIT_PRICE_LIST = 250000;        // 정가
const ASSIFIT_PRICE_OPEN = 110000;        // 오픈 1개월 한정 특가(정가 대비 56% 할인, 기본 판매가)
const ASSIFIT_REFERRAL_DISCOUNT = 11000;  // 초대코드 추가 10% (110,000 × 10%)
const ASSIFIT_PRICE_REFERRAL = 99000;     // 초대코드 적용가
const ASSIFIT_VIP_RATE = 0.15;            // VIP 원장님 현금 커미션
const ASSIFIT_STANDARD_RATE = 0.05;       // 일반 구매자 적립금
const ASSIFIT_SETTLE_DELAY_MS = 7 * 24 * 60 * 60 * 1000; // 미사용 7일 대기

const REFERRAL_CODES = 'assifitReferralCodes';
const REFERRALS = 'assifitReferrals';
const ORDERS = 'assifitOrders';
const PAYOUT_ACCOUNTS = 'assifitPayoutAccounts';

/* ---------- Paddle Billing 공용 상수 · 헬퍼 ---------- */
const PADDLE_API_BASE = 'https://api.paddle.com';
const PADDLE_CHECKOUT_PAGE = 'https://assifit.com/pay'; // /pay.html 은 /pay 로 307 리다이렉트되므로 query 가 유지되는 /pay 를 직접 쓴다
const PADDLE_SIGNATURE_TOLERANCE_SEC = 300; // ts 허용 오차(초). event_id 중복 제거와 함께 리플레이를 막는다.
// 2026-12-30: Base USD 가격으로 새로 만든 Price ID 4종. Paddle 가격마다 국가별 고정가가 붙어 있어
// 손님 국가에 따라 KRW / USD / JPY / CNY 중 하나로 결제된다. (판매 세금은 Automatic based on location)
const PADDLE_PRICES = {
  basicOpen: 'pri_01mb3g3ad27cc37ynw88khatyq',       // 오픈 특가 $110 / ₩110,000 / ¥16,500 / ¥738(CNY)
  basicReferral: 'pri_01mb3g76r3jwezwd17w9915q33',   // 초대코드 10% $99 / ₩99,000 / ¥14,800 / ¥668(CNY)
  basicList: 'pri_01mb3fwznqv8d0ed7809j6861s',       // 정가 $249 / ₩250,000 / ¥32,800 / ¥1,680(CNY) (현재 판매 미사용)
  standardMonthly: 'pri_01mb3ge5ymczynpc1sq19xef05', // 스탠다드 월 구독 $4.99 / ₩4,900 / ¥680 / ¥35(CNY)
};
// 주문 문서의 amount 는 원화(KRW) 기준 금액(110,000 / 99,000 / 250,000 / 4,900)으로 저장한다.
const PADDLE_PRICE_AMOUNTS = {
  [PADDLE_PRICES.basicOpen]: 110000,
  [PADDLE_PRICES.basicReferral]: 99000,
  [PADDLE_PRICES.basicList]: 250000,
  [PADDLE_PRICES.standardMonthly]: 4900,
};
// Price ID 별로 실제 Paddle 거래에 찍히는 통화·금액(Paddle 최소 단위)의 허용 목록.
//  - KRW·JPY: 소수점 없는 통화라 정수 금액 그대로 (110000 = ₩110,000, 16500 = ¥16,500)
//  - USD·CNY: 소수점 2자리라 센트/펀 단위 (11000 = $110.00, 73800 = CN¥738.00)
//  - 세금이 붙으면 totals.total 이 달라지므로 검증은 totals.total / subtotal 중 하나가 이 금액과 같은지로 본다.
const PADDLE_PRICE_CURRENCY_AMOUNTS = {
  [PADDLE_PRICES.basicOpen]: { KRW: 110000, USD: 11000, JPY: 16500, CNY: 73800 },
  [PADDLE_PRICES.basicReferral]: { KRW: 99000, USD: 9900, JPY: 14800, CNY: 66800 },
  [PADDLE_PRICES.basicList]: { KRW: 250000, USD: 24900, JPY: 32800, CNY: 168000 },
  [PADDLE_PRICES.standardMonthly]: { KRW: 4900, USD: 499, JPY: 680, CNY: 3500 },
};
const PADDLE_EVENTS = 'assifitPaddleEvents';
const PADDLE_REVIEWS = 'assifitPaddleReviews';
const PADDLE_SUBSCRIPTIONS = 'assifitPaddleSubscriptions';

function paddleSecretValue(secret) {
  try { return String(secret.value() || '').trim(); } catch (error) { return ''; }
}

function normalizePaddleReturnTo(value) {
  const v = String(value || '').trim().toLowerCase();
  return v === 'd1' || v === 'dark' || v === 'dark-1' ? 'd1' : 'b1';
}

function buildPaddleCheckoutUrl({ orderId, priceId, email, name, returnTo }) {
  const qs = new URLSearchParams();
  qs.set('o', orderId);
  qs.set('p', priceId);
  if (email) qs.set('e', email);
  if (name) qs.set('n', name);
  qs.set('r', normalizePaddleReturnTo(returnTo));
  return `${PADDLE_CHECKOUT_PAGE}?${qs.toString()}`;
}

/* Paddle-Signature: ts=<unix>;h1=<hex>  (h1 이 여러 개일 수 있다) */
function parsePaddleSignature(header) {
  let ts = '';
  const signatures = [];
  String(header || '').split(';').forEach(part => {
    const idx = part.indexOf('=');
    if (idx < 1) return;
    const key = part.slice(0, idx).trim().toLowerCase();
    const raw = part.slice(idx + 1).trim();
    if (!raw) return;
    if (key === 'ts') ts = raw;
    else if (key === 'h1') raw.split(',').forEach(v => { const x = v.trim(); if (x) signatures.push(x); });
  });
  return { ts, signatures };
}

// Paddle 공식 방식: HMAC-SHA256(secret, `${ts}:${rawBody}`) 을 hex 로 만들고 h1 과 timingSafeEqual 로 비교한다.
function verifyPaddleSignature(rawBody, signatureHeader, secret, nowMs = Date.now()) {
  const key = String(secret || '').trim();
  if (!key) return false;
  const { ts, signatures } = parsePaddleSignature(signatureHeader);
  if (!ts || !signatures.length) return false;
  if (!/^\d{10,13}$/.test(ts)) return false;
  const tsNumber = Number(ts);
  const tsMs = ts.length >= 13 ? tsNumber : tsNumber * 1000;
  if (!Number.isFinite(tsMs)) return false;
  if (Math.abs(nowMs - tsMs) > PADDLE_SIGNATURE_TOLERANCE_SEC * 1000) return false;
  const body = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody == null ? '' : rawBody);
  const expected = crypto.createHmac('sha256', key).update(`${ts}:${body}`, 'utf8').digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  let matched = false;
  signatures.forEach(candidate => {
    const candidateBuf = Buffer.from(String(candidate).toLowerCase(), 'utf8');
    if (candidateBuf.length === expectedBuf.length && crypto.timingSafeEqual(candidateBuf, expectedBuf)) matched = true;
  });
  return matched;
}

async function paddleApi(path, options = {}) {
  const apiKey = paddleSecretValue(PADDLE_API_KEY);
  if (!apiKey) {
    const error = new Error('Paddle API 키가 설정되지 않았습니다.');
    error.code = 'PADDLE_API_KEY_MISSING';
    throw error;
  }
  let response;
  try {
    response = await fetch(`${PADDLE_API_BASE}${path}`, {
      method: options.method || 'GET',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    const wrapped = new Error('Paddle API에 연결하지 못했습니다.');
    wrapped.code = 'PADDLE_NETWORK_ERROR';
    throw wrapped;
  }
  let payload = null;
  try { payload = await response.json(); } catch (error) { payload = null; }
  if (!response.ok) {
    const detail = payload && payload.error ? `${payload.error.code || ''} ${payload.error.detail || ''}`.trim() : '';
    const wrapped = new Error(`Paddle API 오류 (HTTP ${response.status}) ${detail}`.trim());
    wrapped.code = `PADDLE_HTTP_${response.status}`;
    wrapped.status = response.status;
    throw wrapped;
  }
  return payload && payload.data !== undefined ? payload.data : payload;
}

function paddleTransactionAmounts(txn) {
  const amounts = [];
  const push = value => { const n = Number(value); if (Number.isFinite(n)) amounts.push(n); };
  const totals = txn && txn.details && txn.details.totals;
  if (totals) { push(totals.total); push(totals.subtotal); }
  const items = Array.isArray(txn && txn.items) ? txn.items : [];
  items.forEach(item => {
    const t = item && item.totals;
    if (t) { push(t.total); push(t.subtotal); }
  });
  return [...new Set(amounts)];
}

// 주문과 Paddle 거래를 대조한다. 가격ID·수량·통화를 1차 기준으로 보고,
// 금액은 세금 모드에 따라 totals.total / totals.subtotal 이 달라지므로 둘 중 하나가
// 그 통화의 예상 금액과 같으면 통과시킨다. (KRW 뿐 아니라 USD·JPY·CNY 현지 결제도 허용)
function paddleTransactionMatchesOrder(txn, order) {
  if (!txn || !order) return { ok: false, reason: 'missing' };
  if (String(txn.status || '').toLowerCase() !== 'completed') return { ok: false, reason: `status:${txn.status || ''}` };
  const priceId = String(order.paddlePriceId || '');
  if (!priceId || !PADDLE_PRICE_AMOUNTS[priceId]) return { ok: false, reason: 'order_price_unknown' };
  if (PADDLE_PRICE_AMOUNTS[priceId] !== Number(order.amount)) return { ok: false, reason: 'order_amount_price_mismatch' };
  const currency = String(txn.currency_code || '').toUpperCase();
  const currencyAmounts = PADDLE_PRICE_CURRENCY_AMOUNTS[priceId] || {};
  const expectedAmount = currencyAmounts[currency];
  if (!expectedAmount) return { ok: false, reason: `currency:${txn.currency_code || ''}` };
  const items = Array.isArray(txn.items) ? txn.items : [];
  if (items.length !== 1) return { ok: false, reason: `items:${items.length}` };
  const item = items[0] || {};
  const txnPriceId = String((item.price && item.price.id) || item.price_id || '');
  if (txnPriceId !== priceId) return { ok: false, reason: `price_mismatch:${txnPriceId}` };
  if (Number(item.quantity == null ? 1 : item.quantity) !== 1) return { ok: false, reason: `quantity:${item.quantity}` };
  const amounts = paddleTransactionAmounts(txn);
  if (!amounts.includes(expectedAmount)) return { ok: false, reason: `amount_mismatch:${currency}:${amounts.join('/') || 'none'}!=${expectedAmount}` };
  const custom = txn.custom_data && typeof txn.custom_data === 'object' ? txn.custom_data : {};
  if (custom.order_id && String(custom.order_id) !== String(order.paymentId || '')) return { ok: false, reason: 'custom_order_mismatch' };
  return { ok: true };
}

function paddleDateValue(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
function paddleTimestamp(value) {
  const date = paddleDateValue(value);
  return date ? admin.firestore.Timestamp.fromDate(date) : null;
}
function paddleSubscriptionPeriodEnd(subscription, txn) {
  const subEnd = paddleDateValue(subscription && subscription.current_billing_period && subscription.current_billing_period.ends_at);
  if (subEnd) return subEnd;
  const txnEnd = paddleDateValue(txn && txn.billing_period && txn.billing_period.ends_at);
  if (txnEnd) return txnEnd;
  return null;
}

// 헷갈리는 O, 0, I, 1 을 뺀 32자
const REFERRAL_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function referralDb() { return admin.firestore(); }

function normalizeReferralInput(value) {
  return String(value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
}

function randomReferralCode() {
  const buf = crypto.randomBytes(4);
  let out = '';
  for (let i = 0; i < 4; i += 1) out += REFERRAL_ALPHABET[buf[i] % REFERRAL_ALPHABET.length];
  return out;
}

function normalizeReferralTier(value) { return String(value || '').toLowerCase() === 'vip' ? 'vip' : 'standard'; }

function referralRewardAmount(tier, paidAmount) {
  const rate = normalizeReferralTier(tier) === 'vip' ? ASSIFIT_VIP_RATE : ASSIFIT_STANDARD_RATE;
  return Math.round(Number(paidAmount || 0) * rate);
}

// 이름 마스킹: 마지막 글자만 남기고 가운데를 가린다 (이슬기 -> **기, 두 글자면 *기)
function maskReferralName(name) {
  const chars = Array.from(String(name || '').trim()).filter(c => c !== ' ');
  if (!chars.length) return '**';
  if (chars.length === 1) return `*${chars[0]}`;
  return '*'.repeat(chars.length - 1) + chars[chars.length - 1];
}

function maskedBuyerLabel(name) { return `${maskReferralName(name)} 원장님`; }

function seoulDateTime(value) {
  let date = null;
  if (!value) return '';
  if (typeof value.toDate === 'function') date = value.toDate();
  else date = value instanceof Date ? value : new Date(value);
  if (!date || Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(date).reduce((acc, part) => ({ ...acc, [part.type]: part.value }), {});
  return `${parts.year}.${parts.month}.${parts.day} ${parts.hour}:${parts.minute}`;
}

function millisOf(value) {
  if (!value) return 0;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.toDate === 'function') return value.toDate().getTime();
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function referralStatusLabel(status, tier) {
  const key = String(status || 'pending');
  const vip = normalizeReferralTier(tier) === 'vip';
  if (key === 'paid') return '지급 완료';
  if (key === 'confirmed') return vip ? '정산 확정' : '적립 확정';
  return vip ? '정산 대기' : '적립 대기';
}

const REFERRAL_REASON_MESSAGES = {
  not_found: '초대코드를 찾을 수 없습니다. 코드를 다시 확인해 주세요.',
  self: '내 초대코드는 사용할 수 없습니다.',
  already_owned: '이미 베이직 이용권을 보유한 계정입니다.',
  inactive: '사용할 수 없는 초대코드입니다.',
};

function shouldAutoConfirmReferral(status, settleAvailableAt) {
  if (String(status || 'pending') !== 'pending') return false;
  const due = millisOf(settleAvailableAt);
  return due > 0 && due <= Date.now();
}

// 7일 대기(환불 가능 기간)가 지난 건은 조회 시점에 정산 확정으로 올린다.
async function autoConfirmSettledReferrals(entries) {
  const targets = entries.filter(entry => shouldAutoConfirmReferral((entry.data || {}).status, (entry.data || {}).settleAvailableAt));
  if (!targets.length) return;
  const batch = referralDb().batch();
  targets.forEach(entry => batch.set(entry.ref, {
    status: 'confirmed',
    confirmedAt: admin.firestore.FieldValue.serverTimestamp(),
    confirmedReason: 'settle-window',
  }, { merge: true }));
  await batch.commit();
  targets.forEach(entry => { entry.data.status = 'confirmed'; });
}

async function readBasicEntitlement(uid) {
  const snap = await referralDb().collection(BASIC_ENTITLEMENT_COLLECTION).doc(uid).get();
  return snap.exists ? (snap.data() || {}) : null;
}

async function checkReferralCodeFor({ uid, email, code }) {
  const normalized = normalizeReferralInput(code);
  if (!normalized) return { valid: false, reason: 'not_found' };
  const snap = await referralDb().collection(REFERRAL_CODES).doc(normalized).get();
  if (!snap.exists) return { valid: false, reason: 'not_found' };
  const item = snap.data() || {};
  if (item.active === false) return { valid: false, reason: 'inactive' };
  if (item.uid && item.uid === uid) return { valid: false, reason: 'self' };
  if (email && item.email && String(item.email).toLowerCase() === String(email).toLowerCase()) return { valid: false, reason: 'self' };
  const mine = await readBasicEntitlement(uid);
  if (mine && mine.active === true) return { valid: false, reason: 'already_owned' };
  return {
    valid: true,
    code: normalized,
    referrerUid: item.uid || null,
    referrerTier: normalizeReferralTier(item.tier),
    referrerName: item.name || '',
    referrerDisplayName: maskedBuyerLabel(item.name || ''),
  };
}

class ReferralCodeTakenError extends Error {}

/**
 * 계정에 초대코드를 귀속시킨다. 이미 있으면 그 코드를 돌려준다.
 * preferredCode(예: SURI)가 다른 사람 것이면 새 4자리 코드로 대체한다.
 */
async function allocateReferralCode(uid, options = {}) {
  const tier = normalizeReferralTier(options.tier);
  const preferred = normalizeReferralInput(options.preferredCode);
  const email = options.email ? String(options.email).toLowerCase() : '';
  const name = options.name || '';

  const owned = await referralDb().collection(REFERRAL_CODES).where('uid', '==', uid).limit(1).get();
  if (!owned.empty) {
    const found = owned.docs[0].data() || {};
    const sameTier = normalizeReferralTier(found.tier) === tier;
    if (sameTier || tier !== 'vip') return { code: owned.docs[0].id, fallbackFrom: null };
  }

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const code = attempt === 0 && preferred ? preferred : randomReferralCode();
    try {
      await referralDb().runTransaction(async tx => {
        const ref = referralDb().collection(REFERRAL_CODES).doc(code);
        const snap = await tx.get(ref);
        if (snap.exists) {
          const item = snap.data() || {};
          if (item.uid === uid) return;
          throw new ReferralCodeTakenError(code);
        }
        tx.set(ref, {
          code,
          uid,
          tier,
          email: email || null,
          name: name || null,
          active: true,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      });
      return { code, fallbackFrom: attempt > 0 && preferred ? preferred : null };
    } catch (error) {
      if (error instanceof ReferralCodeTakenError) continue;
      throw error;
    }
  }
  throw new HttpsError('resource-exhausted', '초대코드를 발급하지 못했습니다. 관리자에게 문의해 주세요.');
}

function requestDisplayName(request, fallback) {
  const token = (request.auth && request.auth.token) || {};
  return String(token.name || fallback || '').trim().slice(0, 60);
}

exports.validateAssifitReferralCode = onCall({ region: 'asia-northeast3' }, async request => {
  const uid = requireBasicAccount(request);
  const email = String(request.auth.token.email || '').toLowerCase();
  const code = normalizeReferralInput(request.data && request.data.code);
  if (!code) return { ok: true, valid: false, reason: 'not_found', message: REFERRAL_REASON_MESSAGES.not_found };
  const checked = await checkReferralCodeFor({ uid, email, code });
  if (!checked.valid) {
    return { ok: true, valid: false, reason: checked.reason, message: REFERRAL_REASON_MESSAGES[checked.reason] || REFERRAL_REASON_MESSAGES.not_found };
  }
  return {
    ok: true,
    valid: true,
    code: checked.code,
    referrerTier: checked.referrerTier,
    referrerDisplayName: checked.referrerDisplayName,
    discountAmount: ASSIFIT_REFERRAL_DISCOUNT,
    finalAmount: ASSIFIT_PRICE_REFERRAL,
    openAmount: ASSIFIT_PRICE_OPEN,
    listAmount: ASSIFIT_PRICE_LIST,
  };
});

/* ------------------------------------------------------------------
 * Paddle 주문 처리 공용 루틴 (웹훅 · 클라이언트 확인 양쪽에서 같은 함수를 쓴다)
 * ------------------------------------------------------------------ */

// 베이직(일회성) 주문 활성화: entitlement · 주문 paid · 초대 5%(VIP 15%) 적립 · 구매자 초대코드 발급.
// 기존 PortOne completeAssifitPayment 의 트랜잭션 블록을 그대로 옮겨 왔다. 주문 status 가 이미 paid 면 다시 지급하지 않는다(멱등).
async function fulfillAssifitPaddleBasicOrder(orderId, txn) {
  const orderRef = referralDb().collection(ORDERS).doc(orderId);
  const outcome = await referralDb().runTransaction(async tx => {
    const orderSnap = await tx.get(orderRef);
    if (!orderSnap.exists) throw new Error('order_missing');
    const order = orderSnap.data() || {};
    if (order.status === 'paid') return { alreadyPaid: true, referralCreated: false, order };
    const uid = String(order.uid || '');
    if (!uid) throw new Error('order_uid_missing');
    const entRef = referralDb().collection(BASIC_ENTITLEMENT_COLLECTION).doc(uid);
    const entSnap = await tx.get(entRef);
    const current = entSnap.exists ? (entSnap.data() || {}) : {};
    const email = String(order.email || '').toLowerCase();
    const buyerName = String(order.name || '').trim();
    const firstUsedAt = current.firstUsedAt || null;
    const amounts = paddleTransactionAmounts(txn);

    tx.set(entRef, {
      active: true,
      uid,
      source: 'payment',
      paymentId: orderId,
      tier: current.tier && TIERS.includes(String(current.tier).toLowerCase()) ? current.tier : 'basic',
      lifetime: current.lifetime === true || !current.tier,
      startedAt: current.startedAt || admin.firestore.Timestamp.fromDate(new Date()),
      name: current.name || buyerName || null,
      email: current.email || email || null,
      grantedAt: current.grantedAt || admin.firestore.FieldValue.serverTimestamp(),
      paidAt: admin.firestore.FieldValue.serverTimestamp(),
      paidAmount: Number(order.amount),
      gateway: 'paddle',
      paddleTransactionId: (txn && txn.id) || null,
      paddleCustomerId: (txn && txn.customer_id) || null,
      paddlePriceId: order.paddlePriceId || null,
    }, { merge: true });

    tx.set(orderRef, {
      status: 'paid',
      paidAt: admin.firestore.FieldValue.serverTimestamp(),
      pgStatus: String((txn && txn.status) || 'completed'),
      pgTxId: (txn && txn.id) || null,
      pgPayMethod: 'paddle',
      gateway: 'paddle',
      paddleTransactionId: (txn && txn.id) || null,
      paddleCustomerId: (txn && txn.customer_id) || null,
      paidCurrency: String((txn && txn.currency_code) || 'KRW'),
      paidTotal: amounts.length ? amounts[0] : Number(order.amount),
    }, { merge: true });

    let referralCreated = false;
    if (order.referralCode && order.referrerUid) {
      const referralRef = referralDb().collection(REFERRALS).doc(`r_${uid}`);
      const referralSnap = await tx.get(referralRef);
      if (!referralSnap.exists) {
        tx.set(referralRef, {
          referrerUid: order.referrerUid,
          referrerCode: order.referralCode,
          referrerTier: normalizeReferralTier(order.referrerTier),
          buyerUid: uid,
          buyerName: buyerName || '',
          buyerEmail: email || '',
          paidAmount: Number(order.amount),
          rewardAmount: referralRewardAmount(order.referrerTier, order.amount),
          status: firstUsedAt ? 'confirmed' : 'pending',
          settleAvailableAt: admin.firestore.Timestamp.fromMillis(Date.now() + ASSIFIT_SETTLE_DELAY_MS),
          paymentId: orderId,
          gateway: 'paddle',
          paddleTransactionId: (txn && txn.id) || null,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          confirmedAt: firstUsedAt ? admin.firestore.FieldValue.serverTimestamp() : null,
        });
        referralCreated = true;
      }
    }
    return { alreadyPaid: false, referralCreated, order };
  });

  const order = outcome.order || {};
  const uid = String(order.uid || '');
  let referralCode = order.issuedReferralCode || '';
  if (uid && !referralCode) {
    const current = await readBasicEntitlement(uid);
    referralCode = (current && current.referralCode) || '';
    if (!referralCode) {
      const email = String(order.email || '').toLowerCase();
      const buyerName = String(order.name || '').trim();
      const issued = await allocateReferralCode(uid, {
        tier: 'standard',
        email,
        name: buyerName || (current && current.name) || '',
      });
      referralCode = issued.code;
    }
    await referralDb().collection(BASIC_ENTITLEMENT_COLLECTION).doc(uid).set({ referralCode }, { merge: true });
    await orderRef.set({ issuedReferralCode: referralCode }, { merge: true });
  }

  return {
    ok: true, active: true, already: Boolean(outcome.alreadyPaid),
    referralCode: referralCode || null, amount: Number(order.amount || 0),
    referralCreated: Boolean(outcome.referralCreated),
    uid,
  };
}

// 월 구독(스탠다드) 주문 활성화: 기존 completeAssifitTierPayment 트랜잭션을 그대로 옮기고
// 만료일은 구독 기간(current_billing_period.ends_at / 거래 billing_period.ends_at)을 우선 쓴다.
async function fulfillAssifitPaddleTierOrder(orderId, txn, subscription) {
  const orderRef = referralDb().collection(ORDERS).doc(orderId);
  const outcome = await referralDb().runTransaction(async tx => {
    const orderSnap = await tx.get(orderRef);
    if (!orderSnap.exists) throw new Error('order_missing');
    const order = orderSnap.data() || {};
    if (order.status === 'paid') return { alreadyPaid: true, order };
    const uid = String(order.uid || '');
    if (!uid) throw new Error('order_uid_missing');
    const tier = normalizeTier(order.tier);
    if (order.kind !== 'tier' || !tierIsMonthly(tier)) throw new Error('not_tier_order');
    const entRef = referralDb().collection(BASIC_ENTITLEMENT_COLLECTION).doc(uid);
    const entSnap = await tx.get(entRef);
    const current = entSnap.exists ? (entSnap.data() || {}) : {};
    const currentTier = entitlementTier(current);
    const currentExpire = entitlementExpireMillis(current);
    const sameTier = currentTier === tier;
    const started = sameTier && entitlementStartMillis(current) ? new Date(entitlementStartMillis(current)) : new Date();
    const periodEnd = paddleSubscriptionPeriodEnd(subscription, txn);
    let expires;
    if (periodEnd) {
      expires = periodEnd;
    } else {
      const base = sameTier && currentExpire ? Math.max(Date.now(), currentExpire) : Date.now();
      expires = addMonthsFrom(new Date(base), Number(order.months || 1));
    }
    const subscriptionId = (txn && txn.subscription_id) || (subscription && subscription.id) || null;
    tx.set(entRef, {
      active: true, uid, source: 'subscription', tier, lifetime: false,
      startedAt: admin.firestore.Timestamp.fromDate(started),
      expiresAt: admin.firestore.Timestamp.fromDate(expires),
      name: current.name || order.name || null,
      email: current.email || order.email || null,
      grantedAt: current.grantedAt || admin.firestore.FieldValue.serverTimestamp(),
      paidAt: admin.firestore.FieldValue.serverTimestamp(),
      tierUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
      tierUpdatedBy: 'subscription',
      gateway: 'paddle',
      paddleSubscriptionId: subscriptionId,
      paddleCustomerId: (txn && txn.customer_id) || (subscription && subscription.customer_id) || null,
      subscriptionStatus: (subscription && subscription.status) || 'active',
      cancelScheduledAt: (subscription && subscription.scheduled_change && subscription.scheduled_change.effective_at) || null,
    }, { merge: true });
    tx.set(orderRef, {
      status: 'paid', paidAt: admin.firestore.FieldValue.serverTimestamp(),
      pgStatus: String((txn && txn.status) || 'completed'),
      pgTxId: (txn && txn.id) || null, pgPayMethod: 'paddle', gateway: 'paddle',
      paddleTransactionId: (txn && txn.id) || null,
      paddleSubscriptionId: subscriptionId,
      paddleCustomerId: (txn && txn.customer_id) || (subscription && subscription.customer_id) || null,
      paidCurrency: String((txn && txn.currency_code) || 'KRW'),
      expiresAt: expires.toISOString(),
    }, { merge: true });
    return { alreadyPaid: false, order };
  });
  return { ok: true, active: true, already: Boolean(outcome.alreadyPaid), uid: String((outcome.order || {}).uid || '') };
}

// 구독 문서 기억용 레코드(assifitPaddleSubscriptions/{sub_id}) — 웹훅과 첫 결제 확인이 같이 쓴다.
async function rememberPaddleSubscription({ subscriptionId, uid, orderId, order, subscription, txn }) {
  if (!subscriptionId) return;
  const sub = subscription && subscription.id === subscriptionId ? subscription : null;
  const periodStart = paddleDateValue(
    (sub && sub.current_billing_period && sub.current_billing_period.starts_at)
    || (txn && txn.billing_period && txn.billing_period.starts_at)
  );
  const periodEnd = paddleDateValue(
    (sub && sub.current_billing_period && sub.current_billing_period.ends_at)
    || (txn && txn.billing_period && txn.billing_period.ends_at)
  );
  await referralDb().collection(PADDLE_SUBSCRIPTIONS).doc(subscriptionId).set({
    subscriptionId,
    uid: uid || null,
    orderId: orderId || null,
    email: (order && order.email) || null,
    name: (order && order.name) || null,
    customerId: (sub && sub.customer_id) || (txn && txn.customer_id) || null,
    status: (sub && sub.status) || 'active',
    priceId: (order && order.paddlePriceId) || null,
    currentPeriodStart: periodStart ? admin.firestore.Timestamp.fromDate(periodStart) : null,
    currentPeriodEnd: periodEnd ? admin.firestore.Timestamp.fromDate(periodEnd) : null,
    cancelScheduledAt: (sub && sub.scheduled_change && sub.scheduled_change.effective_at) || null,
    lastTransactionId: (txn && txn.id) || null,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  }, { merge: true });
}

// subscription.created / activated / updated / resumed / past_due / paused / canceled 공통 처리.
// - active·trialing: 스탠다드 이용권을 구독 기간 끝까지 켠다(더 높은 등급은 건드리지 않는다).
// - canceled: 이미 받은 기간 끝까지만 쓴다.
// - past_due·paused: 상태만 기록하고 기간 내 이용은 유지한다.
async function syncAssifitPaddleSubscription(subscription, eventType) {
  if (!subscription || !subscription.id) return { handled: false, reason: 'no_subscription' };
  const subId = String(subscription.id);
  const subRef = referralDb().collection(PADDLE_SUBSCRIPTIONS).doc(subId);
  const existingSnap = await subRef.get();
  const existing = existingSnap.exists ? (existingSnap.data() || {}) : {};
  const custom = subscription.custom_data && typeof subscription.custom_data === 'object' ? subscription.custom_data : {};
  const orderId = String(custom.order_id || existing.orderId || '');
  let order = null;
  if (orderId) {
    const os = await referralDb().collection(ORDERS).doc(orderId).get();
    if (os.exists) order = os.data() || {};
  }
  const uid = String((order && order.uid) || existing.uid || '');
  if (!uid) return { handled: false, reason: 'uid_missing', subId };
  const status = String(subscription.status || '').toLowerCase() || String(existing.status || '');
  const periodStart = paddleDateValue(subscription.current_billing_period && subscription.current_billing_period.starts_at);
  const periodEnd = paddleDateValue(subscription.current_billing_period && subscription.current_billing_period.ends_at);
  const scheduled = (subscription.scheduled_change && subscription.scheduled_change.effective_at) || null;
  const buyerEmail = (order && order.email) || existing.email || '';

  await subRef.set({
    subscriptionId: subId,
    uid,
    orderId: orderId || null,
    email: buyerEmail || null,
    name: (order && order.name) || existing.name || null,
    customerId: subscription.customer_id || existing.customerId || null,
    status,
    priceId: (subscription.items && subscription.items[0] && subscription.items[0].price && subscription.items[0].price.id) || existing.priceId || null,
    currentPeriodStart: periodStart ? admin.firestore.Timestamp.fromDate(periodStart) : null,
    currentPeriodEnd: periodEnd ? admin.firestore.Timestamp.fromDate(periodEnd) : null,
    cancelScheduledAt: scheduled,
    lastEventType: eventType || null,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    createdAt: existing.createdAt || admin.firestore.FieldValue.serverTimestamp(),
  }, { merge: true });

  if (await isOperatorEmail(buyerEmail)) {
    return { handled: true, uid, subId, status, operator: true };
  }

  const entRef = referralDb().collection(BASIC_ENTITLEMENT_COLLECTION).doc(uid);
  const entSnap = await entRef.get();
  const current = entSnap.exists ? (entSnap.data() || {}) : {};
  const currentTier = entitlementTier(current);
  const currentRank = tierRankOf(currentTier);
  const standardRank = tierRankOf('standard');
  const activeStatuses = ['active', 'trialing'];
  const isActive = activeStatuses.includes(status);
  const ownsThisSub = current.paddleSubscriptionId === subId || current.source === 'subscription';
  if (!isActive && !ownsThisSub) {
    return { handled: true, uid, subId, status, entitlementTouched: false };
  }

  const update = {
    uid,
    gateway: 'paddle',
    paddleSubscriptionId: subId,
    paddleCustomerId: subscription.customer_id || current.paddleCustomerId || null,
    subscriptionStatus: status || null,
    cancelScheduledAt: scheduled,
  };

  if (isActive) {
    // 선물·운영자 수동 변경으로 더 높은 등급(프리미엄·맥스)을 쓰는 계정은 덮어쓰지 않는다.
    if (currentRank > standardRank) {
      return { handled: true, uid, subId, status, entitlementTouched: false, note: 'higher_tier_kept' };
    }
    update.active = true;
    update.tier = 'standard';
    update.lifetime = false;
    update.source = 'subscription';
    if (!current.startedAt) update.startedAt = admin.firestore.Timestamp.fromDate(periodStart || new Date());
    if (periodEnd) update.expiresAt = admin.firestore.Timestamp.fromDate(periodEnd);
    else if (!current.expiresAt) update.expiresAt = admin.firestore.Timestamp.fromDate(addMonthsFrom(new Date(), 1));
    if (!current.grantedAt) update.grantedAt = admin.firestore.FieldValue.serverTimestamp();
    update.tierUpdatedAt = admin.firestore.FieldValue.serverTimestamp();
    update.tierUpdatedBy = 'subscription';
  } else if (status === 'canceled') {
    // 해지: 마지막 결제 기간 끝까지만 사용. ends_at 이 있으면 그 시각으로 만료를 맞춘다.
    if (currentRank <= standardRank) {
      update.tier = 'standard';
      if (periodEnd) update.expiresAt = admin.firestore.Timestamp.fromDate(periodEnd);
      update.tierUpdatedAt = admin.firestore.FieldValue.serverTimestamp();
      update.tierUpdatedBy = 'subscription';
    }
  } else {
    // past_due / paused 등: 상태만 기록하고 기간 내 이용은 유지한다.
    if (currentRank <= standardRank) {
      update.tierUpdatedAt = admin.firestore.FieldValue.serverTimestamp();
      update.tierUpdatedBy = 'subscription';
    }
  }
  await entRef.set(update, { merge: true });
  return { handled: true, uid, subId, status, entitlementTouched: true };
}

async function processPaddleTransactionCompleted(txn) {
  const custom = txn && txn.custom_data && typeof txn.custom_data === 'object' ? txn.custom_data : {};
  const orderId = String(custom.order_id || '').trim();
  if (!/^[A-Za-z0-9_-]{6,40}$/.test(orderId)) return { status: 'ignored', reason: 'no_order_id', transactionId: (txn && txn.id) || null };
  const orderSnap = await referralDb().collection(ORDERS).doc(orderId).get();
  if (!orderSnap.exists) return { status: 'ignored', reason: 'order_not_found', orderId, transactionId: (txn && txn.id) || null };
  const order = orderSnap.data() || {};
  if (order.gateway !== 'paddle') return { status: 'ignored', reason: 'non_paddle_order', orderId, transactionId: (txn && txn.id) || null };
  const origin = String((txn && txn.origin) || '').toLowerCase();
  const isRecurring = origin === 'subscription_recurring' || origin === 'subscription_charge' || origin === 'subscription_update';

  // 이미 paid 인 주문에 대한 구독 갱신 결제(origin subscription_*): 새 지급 없이 다음 결제 기간까지 만료일을 연장한다.
  // 주문이 아직 pending 이면(첫 구독 결제가 subscription_charge origin 으로 올 수 있다) 아래 일반 활성화로 내려간다.
  if (isRecurring && order.status === 'paid') {
    const subId = String((txn && txn.subscription_id) || '');
    if (!subId) return { status: 'review', reason: 'recurring_without_subscription', orderId, transactionId: (txn && txn.id) || null };
    let subscription = null;
    try { subscription = await paddleApi(`/subscriptions/${encodeURIComponent(subId)}`); } catch (error) { subscription = null; }
    const subRef = referralDb().collection(PADDLE_SUBSCRIPTIONS).doc(subId);
    const existingSnap = await subRef.get();
    const existing = existingSnap.exists ? (existingSnap.data() || {}) : {};
    const uid = String(existing.uid || order.uid || '');
    if (!uid) return { status: 'review', reason: 'recurring_uid_missing', orderId, transactionId: (txn && txn.id) || null };
    const periodEnd = paddleSubscriptionPeriodEnd(subscription, txn);
    if (periodEnd) {
      const entRef = referralDb().collection(BASIC_ENTITLEMENT_COLLECTION).doc(uid);
      const entSnap = await entRef.get();
      const current = entSnap.exists ? (entSnap.data() || {}) : {};
      const currentExpire = entitlementExpireMillis(current);
      const nextExpire = new Date(Math.max(periodEnd.getTime(), currentExpire || 0));
      if (!(await isOperatorEmail(current.email || existing.email || order.email || '')) && tierRankOf(entitlementTier(current)) <= tierRankOf('standard')) {
        await entRef.set({
          active: true, uid, tier: 'standard', lifetime: false, source: 'subscription',
          expiresAt: admin.firestore.Timestamp.fromDate(nextExpire),
          subscriptionStatus: (subscription && subscription.status) || current.subscriptionStatus || 'active',
          cancelScheduledAt: (subscription && subscription.scheduled_change && subscription.scheduled_change.effective_at) || null,
          paddleSubscriptionId: subId,
          tierUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
          tierUpdatedBy: 'subscription',
        }, { merge: true });
      }
    }
    await subRef.set({
      subscriptionId: subId, uid,
      lastTransactionId: (txn && txn.id) || null,
      lastRenewalAt: admin.firestore.FieldValue.serverTimestamp(),
      currentPeriodEnd: periodEnd ? admin.firestore.Timestamp.fromDate(periodEnd) : (existing.currentPeriodEnd || null),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });
    return { status: 'processed', kind: 'renewal', orderId, uid, subscriptionId: subId, transactionId: (txn && txn.id) || null };
  }

  const match = paddleTransactionMatchesOrder(txn, order);
  if (!match.ok) {
    return { status: 'review', reason: match.reason, orderId, transactionId: (txn && txn.id) || null };
  }

  if (order.kind === 'tier') {
    const subId = String((txn && txn.subscription_id) || '');
    let subscription = null;
    if (subId) {
      try { subscription = await paddleApi(`/subscriptions/${encodeURIComponent(subId)}`); } catch (error) { subscription = null; }
      if (!subscription) subscription = { id: subId, status: 'active', customer_id: (txn && txn.customer_id) || null };
    }
    const result = await fulfillAssifitPaddleTierOrder(orderId, txn, subscription);
    await rememberPaddleSubscription({ subscriptionId: subId, uid: result.uid, orderId, order, subscription, txn });
    return { status: 'processed', kind: 'tier', orderId, uid: result.uid, already: result.already, subscriptionId: subId || null, transactionId: (txn && txn.id) || null };
  }

  const result = await fulfillAssifitPaddleBasicOrder(orderId, txn);
  return { status: 'processed', kind: 'basic', orderId, uid: result.uid, already: result.already, transactionId: (txn && txn.id) || null };
}

exports.prepareAssifitPayment = onCall({ region: 'asia-northeast3' }, async request => {
  const uid = requireBasicAccount(request);
  const email = String(request.auth.token.email || '').toLowerCase();
  const code = normalizeReferralInput(request.data && request.data.referralCode);

  const mine = await readBasicEntitlement(uid);
  if (mine && mine.active === true) throw new HttpsError('failed-precondition', '이미 베이직 이용권을 보유한 계정입니다.');

  let referral = null;
  if (code) {
    const checked = await checkReferralCodeFor({ uid, email, code });
    if (!checked.valid) throw new HttpsError('invalid-argument', REFERRAL_REASON_MESSAGES[checked.reason] || REFERRAL_REASON_MESSAGES.not_found);
    referral = checked;
  }

  const amount = referral ? ASSIFIT_PRICE_REFERRAL : ASSIFIT_PRICE_OPEN;
  const priceId = referral ? PADDLE_PRICES.basicReferral : PADDLE_PRICES.basicOpen;
  const paymentId = `asf-${uid.slice(0, 12)}-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`.slice(0, 40);
  const name = String((request.data && request.data.buyerName) || '').trim().slice(0, 60) || requestDisplayName(request, '');
  const buyerPhone = cleanPhone(request.data && request.data.buyerPhone).slice(0, 20);
  const returnTo = normalizePaddleReturnTo(request.data && request.data.returnTo);

  await referralDb().collection(ORDERS).doc(paymentId).set({
    paymentId,
    uid,
    email: email || null,
    name: name || null,
    buyerPhone: buyerPhone || null,
    amount,
    listAmount: ASSIFIT_PRICE_LIST,
    openAmount: ASSIFIT_PRICE_OPEN,
    currency: 'KRW',
    kind: 'basic',
    gateway: 'paddle',
    paddlePriceId: priceId,
    returnTo,
    referralCode: referral ? referral.code : null,
    referrerUid: referral ? referral.referrerUid : null,
    referrerTier: referral ? referral.referrerTier : null,
    status: 'pending',
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  return {
    ok: true,
    paymentId,
    priceId,
    amount,
    currency: 'KRW',
    gateway: 'paddle',
    orderName: '어시핏 베이직 이용권',
    checkoutUrl: buildPaddleCheckoutUrl({ orderId: paymentId, priceId, email, name, returnTo }),
    referralApplied: Boolean(referral),
    discountAmount: referral ? ASSIFIT_REFERRAL_DISCOUNT : 0,
  };
});

exports.completeAssifitPayment = onCall({ region: 'asia-northeast3', secrets: [PADDLE_API_KEY] }, async request => {
  const uid = requireBasicAccount(request);
  const paymentId = String((request.data && request.data.paymentId) || '').trim();
  if (!/^[A-Za-z0-9_-]{6,40}$/.test(paymentId)) throw new HttpsError('invalid-argument', '주문 번호가 올바르지 않습니다.');
  const transactionId = String((request.data && request.data.transactionId) || '').trim();

  const orderRef = referralDb().collection(ORDERS).doc(paymentId);
  const orderSnap = await orderRef.get();
  if (!orderSnap.exists) throw new HttpsError('not-found', '주문 정보를 찾을 수 없습니다.');
  const order = orderSnap.data() || {};
  if (order.uid !== uid) throw new HttpsError('permission-denied', '본인 주문만 확인할 수 있습니다.');
  if (order.gateway !== 'paddle') {
    // PortOne 시절 pending 주문: 자동 확인하지 않고 앱이 로컬 대기 기록을 지울 수 있게 legacy 로 알려 준다.
    return { ok: true, active: false, legacy: true };
  }
  if (order.kind === 'tier') {
    return { ok: true, active: false, pending: order.status !== 'paid', tierOrder: true };
  }
  if (order.status === 'paid') {
    return { ok: true, already: true, active: true, referralCode: order.issuedReferralCode || null, amount: Number(order.amount) };
  }
  if (!/^txn_[a-z0-9]{10,40}$/i.test(transactionId)) {
    return { ok: true, active: false, pending: true };
  }

  let txn = null;
  try {
    txn = await paddleApi(`/transactions/${encodeURIComponent(transactionId)}`);
  } catch (error) {
    if (error.code === 'PADDLE_API_KEY_MISSING') {
      // 서버 API 키가 없으면 웹훅이 처리할 때까지 pending 으로 둔다.
      return { ok: true, active: false, pending: true };
    }
    console.error('paddle transaction lookup failed', error.code || '', error.message || '');
    if (error.status === 404) throw new HttpsError('failed-precondition', '결제 정보를 찾지 못했습니다. 잠시 후 다시 시도해 주세요.');
    throw new HttpsError('unavailable', '결제 정보를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.');
  }
  if (!txn || String(txn.id || '') !== transactionId) throw new HttpsError('failed-precondition', '결제 정보가 일치하지 않습니다.');
  const custom = txn.custom_data && typeof txn.custom_data === 'object' ? txn.custom_data : {};
  if (String(custom.order_id || '') !== paymentId) throw new HttpsError('failed-precondition', '이 주문의 결제가 아닙니다.');
  const match = paddleTransactionMatchesOrder(txn, order);
  if (!match.ok) throw new HttpsError('failed-precondition', '결제 정보가 주문과 일치하지 않습니다. (' + match.reason + ')');

  const result = await fulfillAssifitPaddleBasicOrder(paymentId, txn);
  return {
    ok: true,
    active: true,
    already: Boolean(result.already),
    referralCode: result.referralCode || null,
    amount: Number(order.amount),
    referralCreated: Boolean(result.referralCreated),
  };
});

exports.markAssifitFirstUse = onCall({ region: 'asia-northeast3' }, async request => {
  const uid = requireBasicAccount(request);
  const feature = String((request.data && request.data.feature) || '').slice(0, 40);
  const entRef = referralDb().collection(BASIC_ENTITLEMENT_COLLECTION).doc(uid);
  const entSnap = await entRef.get();
  if (!entSnap.exists || (entSnap.data() || {}).active !== true) return { ok: true, skipped: true };
  const current = entSnap.data() || {};
  if (!current.firstUsedAt) {
    await entRef.set({
      firstUsedAt: admin.firestore.FieldValue.serverTimestamp(),
      firstFeature: feature || null,
    }, { merge: true });
  }
  const referralRef = referralDb().collection(REFERRALS).doc(`r_${uid}`);
  const referralSnap = await referralRef.get();
  if (referralSnap.exists && (referralSnap.data() || {}).status === 'pending') {
    await referralRef.set({
      status: 'confirmed',
      confirmedAt: admin.firestore.FieldValue.serverTimestamp(),
      confirmedReason: 'first-use',
    }, { merge: true });
    return { ok: true, confirmed: true };
  }
  return { ok: true, confirmed: false };
});

exports.getMyAssifitReferralInfo = onCall({ region: 'asia-northeast3' }, async request => {
  const uid = requireBasicAccount(request);
  const entitle = await readBasicEntitlement(uid);
  const active = Boolean(entitle && entitle.active === true);
  const isVipAccount = entitlementIsVip(entitle);
  const tier = isVipAccount ? 'vip' : 'standard';
  const code = (entitle && entitle.referralCode) || '';

  const accountSnap = await referralDb().collection(PAYOUT_ACCOUNTS).doc(uid).get();
  const payoutAccount = accountSnap.exists ? (accountSnap.data() || null) : null;

  if (!active) {
    return {
      ok: true,
      hasEntitlement: false,
      tier,
      isVip: tier === 'vip',
      code: '',
      invitedCount: 0,
      summary: { confirmedAmount: 0, pendingAmount: 0, paidAmount: 0, totalAmount: 0 },
      payoutAccount,
      referrals: [],
    };
  }

  const snap = await referralDb().collection(REFERRALS).where('referrerUid', '==', uid).limit(300).get();
  const entries = snap.docs.map(doc => ({ ref: doc.ref, data: doc.data() || {} }));
  await autoConfirmSettledReferrals(entries);
  const rows = entries.map(entry => {
    const d = entry.data;
    return {
      id: entry.ref.id,
      name: maskedBuyerLabel(d.buyerName),
      at: seoulDateTime(d.createdAt),
      status: String(d.status || 'pending'),
      statusLabel: referralStatusLabel(d.status, d.referrerTier),
      amount: Number(d.rewardAmount || 0),
      paidAmount: Number(d.paidAmount || 0),
      sortKey: millisOf(d.createdAt),
    };
  }).sort((a, b) => b.sortKey - a.sortKey);

  const summary = { confirmedAmount: 0, pendingAmount: 0, paidAmount: 0, totalAmount: 0 };
  rows.forEach(row => {
    summary.totalAmount += row.amount;
    if (row.status === 'paid') summary.paidAmount += row.amount;
    else if (row.status === 'confirmed') summary.confirmedAmount += row.amount;
    else summary.pendingAmount += row.amount;
  });

  return {
    ok: true,
    hasEntitlement: true,
    tier,
    isVip: tier === 'vip',
    code,
    invitedCount: rows.length,
    summary,
    payoutAccount,
    referrals: rows.map(({ sortKey, ...rest }) => rest),
  };
});

exports.issueMyAssifitReferralCode = onCall({ region: 'asia-northeast3' }, async request => {
  const uid = requireBasicAccount(request);
  const email = String((request.auth.token && request.auth.token.email) || '').toLowerCase();
  const entitle = await readBasicEntitlement(uid);
  if (!entitle || entitle.active !== true) {
    throw new HttpsError('failed-precondition', '베이직 이용권을 먼저 구매하면 내 초대코드가 발급됩니다.');
  }
  const tier = entitlementIsVip(entitle) ? 'vip' : 'standard';
  let code = entitle.referralCode || '';
  if (!code) {
    const issued = await allocateReferralCode(uid, {
      tier,
      email,
      name: entitle.name || requestDisplayName(request, ''),
    });
    code = issued.code;
    await referralDb().collection(BASIC_ENTITLEMENT_COLLECTION).doc(uid).set({ referralCode: code }, { merge: true });
  }
  return { ok: true, code, tier, isVip: tier === 'vip' };
});

exports.saveMyAssifitPayoutAccount = onCall({ region: 'asia-northeast3' }, async request => {
  const uid = requireBasicAccount(request);
  const bank = String((request.data && request.data.bank) || '').trim().slice(0, 30);
  const accountNumber = String((request.data && request.data.accountNumber) || '').replace(/[^0-9-]/g, '').slice(0, 30);
  const holder = String((request.data && request.data.holder) || '').trim().slice(0, 30);
  if (!bank) throw new HttpsError('invalid-argument', '은행을 입력해 주세요.');
  if (accountNumber.replace(/-/g, '').length < 6) throw new HttpsError('invalid-argument', '계좌번호를 확인해 주세요.');
  if (!holder) throw new HttpsError('invalid-argument', '예금주를 입력해 주세요.');
  await referralDb().collection(PAYOUT_ACCOUNTS).doc(uid).set({
    bank,
    accountNumber,
    holder,
    uid,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  }, { merge: true });
  return { ok: true, payoutAccount: { bank, accountNumber, holder } };
});

exports.listAssifitReferrals = onCall({ region: 'asia-northeast3' }, async request => {
  await requirePurchaseAdmin(request);
  const wanted = String((request.data && request.data.status) || '').trim();
  const snap = await referralDb().collection(REFERRALS).orderBy('createdAt', 'desc').limit(300).get();
  const entries = snap.docs.map(doc => ({ ref: doc.ref, data: doc.data() || {} }));
  await autoConfirmSettledReferrals(entries);
  const rows = entries.map(entry => entry.data);
  const filtered = wanted ? rows.filter(row => String(row.status || 'pending') === wanted) : rows;

  const referrerUids = [...new Set(filtered.map(row => row.referrerUid).filter(Boolean))];
  const referralCodes = [...new Set(filtered.map(row => row.referrerCode).filter(Boolean))];

  const accountSnaps = referrerUids.length
    ? await referralDb().getAll(...referrerUids.map(uid => referralDb().collection(PAYOUT_ACCOUNTS).doc(uid)))
    : [];
  const accounts = {};
  accountSnaps.forEach(doc => { if (doc.exists) accounts[doc.id] = doc.data() || {}; });

  const codeSnaps = referralCodes.length
    ? await referralDb().getAll(...referralCodes.map(code => referralDb().collection(REFERRAL_CODES).doc(code)))
    : [];
  const codeNames = {};
  codeSnaps.forEach(doc => { if (doc.exists) codeNames[doc.id] = (doc.data() || {}).name || ''; });

  const items = filtered.map(row => {
    const tier = normalizeReferralTier(row.referrerTier);
    return {
      id: `r_${row.buyerUid}`,
      referrerUid: row.referrerUid || '',
      referrerCode: row.referrerCode || '',
      referrerTier: tier,
      referrerName: codeNames[row.referrerCode] || '',
      buyerName: row.buyerName || '',
      buyerEmail: row.buyerEmail || '',
      paidAmount: Number(row.paidAmount || 0),
      rewardAmount: Number(row.rewardAmount || 0),
      status: String(row.status || 'pending'),
      statusLabel: referralStatusLabel(row.status, row.referrerTier),
      at: seoulDateTime(row.createdAt),
      settleAvailableAt: seoulDateTime(row.settleAvailableAt),
      paidAtLabel: seoulDateTime(row.paidAt),
      paymentId: row.paymentId || '',
      account: accounts[row.referrerUid] || null,
    };
  });

  const totals = { pending: 0, confirmed: 0, paid: 0 };
  const standardTotals = { pending: 0, confirmed: 0, paid: 0, count: 0 };
  items.forEach(item => {
    if (item.referrerTier === 'vip') {
      if (item.status === 'pending') totals.pending += item.rewardAmount;
      else if (item.status === 'confirmed') totals.confirmed += item.rewardAmount;
      else totals.paid += item.rewardAmount;
    } else {
      standardTotals.count += 1;
      if (item.status === 'pending') standardTotals.pending += item.rewardAmount;
      else if (item.status === 'confirmed') standardTotals.confirmed += item.rewardAmount;
      else standardTotals.paid += item.rewardAmount;
    }
  });

  return { ok: true, items, totals, standardTotals };
});

exports.markAssifitReferralPaid = onCall({ region: 'asia-northeast3' }, async request => {
  await requirePurchaseAdmin(request);
  const ids = Array.isArray(request.data && request.data.ids) ? request.data.ids.map(String).filter(Boolean) : [];
  if (!ids.length) throw new HttpsError('invalid-argument', '지급 완료로 바꿀 건을 선택해 주세요.');
  const who = String(request.auth.token.email || '');
  const batch = referralDb().batch();
  const done = [];
  for (const id of ids.slice(0, 100)) {
    if (!/^r_[A-Za-z0-9]{6,128}$/.test(id)) continue;
    batch.set(referralDb().collection(REFERRALS).doc(id), {
      status: 'paid',
      paidAt: admin.firestore.FieldValue.serverTimestamp(),
      paidBy: who,
    }, { merge: true });
    done.push(id);
  }
  await batch.commit();
  return { ok: true, count: done.length, ids: done };
});

/* ------------------------------------------------------------------
 * 운영자 모드 · 등급별 회원 관리 · 선물코드(등급+기간) · 월 구독 업그레이드
 * ------------------------------------------------------------------ */
async function readPlanPrices() {
  const prices = { ...DEFAULT_PLAN_PRICES };
  const extras = {};
  try {
    const snap = await admin.firestore().collection(PLAN_COLLECTION).get();
    snap.forEach(doc => {
      const tier = normalizeTier(doc.id);
      if (!tierIsMonthly(tier)) return;
      const data = doc.data() || {};
      extras[tier] = data;
      const price = Number(data.price);
      if (Number.isFinite(price) && price >= 0) prices[tier] = price;
    });
  } catch (error) {
    console.error('plan price read failed', error);
  }
  return { prices, extras };
}

exports.getAssifitPlans = onCall({ region: 'asia-northeast3' }, async () => {
  const { prices, extras } = await readPlanPrices();
  const plans = ['standard', 'premium', 'max'].map(tier => {
    const openForSale = PLAN_OPEN_FOR_SALE[tier] === true;
    const price = Number(prices[tier] || 0);
    return {
      tier,
      label: TIER_LABELS[tier],
      price,
      available: openForSale && price > 0,
      comingSoon: !openForSale,
      note: PLAN_NOTES[tier] || String((extras[tier] || {}).storageLimitLabel || ''),
    };
  });
  return { ok: true, plans, currency: 'KRW', months: 1 };
});

exports.listAssifitMembers = onCall({ region: 'asia-northeast3' }, async (request) => {
  await requireOperator(request);
  const wanted = String(request.data?.tier || 'all').trim().toLowerCase();
  const users = new Map();
  let pageToken;
  for (let page = 0; page < 5; page += 1) {
    const result = await admin.auth().listUsers(1000, pageToken);
    result.users.forEach(user => users.set(user.uid, user));
    pageToken = result.pageToken;
    if (!pageToken) break;
  }
  const entSnap = await admin.firestore().collection(BASIC_ENTITLEMENT_COLLECTION).limit(1000).get();
  const entitlements = new Map();
  entSnap.forEach(doc => entitlements.set(doc.id, doc.data() || {}));
  const operatorEmails = new Set([PURCHASE_ADMIN_EMAIL]);
  try {
    const opSnap = await admin.firestore().collection(OPERATOR_COLLECTION).get();
    opSnap.forEach(doc => {
      const data = doc.data() || {};
      if (data.active !== false) operatorEmails.add(String(data.email || doc.id || '').toLowerCase());
    });
  } catch (error) { console.error('operator list read failed', error); }
  const rows = [];
  users.forEach(user => {
    const data = entitlements.get(user.uid) || null;
    entitlements.delete(user.uid);
    const info = accountInfoFor({ uid: user.uid, email: user.email, name: user.displayName, data, operator: false });
    rows.push({
      uid: user.uid,
      email: user.email || '',
      name: user.displayName || (data && data.name) || '',
      tier: data ? info.tier : 'none',
      tierLabel: data ? info.tierLabel : '미등록',
      isOperator: operatorEmails.has(String(user.email || '').toLowerCase()),
      active: info.active,
      isVip: info.isVip,
      startedAt: info.startedAt,
      expiresAt: info.expiresAt,
      daysLeft: info.daysLeft,
      lifetime: info.lifetime,
      expired: info.expired,
      source: info.source,
      joinedAt: seoulDateOf(user.metadata && user.metadata.creationTime),
      lastSignIn: seoulDateOf(user.metadata && user.metadata.lastSignInTime),
    });
  });
  entitlements.forEach((data, uid) => {
    const info = accountInfoFor({ uid, email: data.email, name: data.name, data, operator: false });
    rows.push({
      uid, email: data.email || '', name: data.name || '',
      tier: info.tier, tierLabel: info.tierLabel, isOperator: operatorEmails.has(String(data.email || '').toLowerCase()),
      active: info.active, isVip: info.isVip,
      startedAt: info.startedAt, expiresAt: info.expiresAt, daysLeft: info.daysLeft,
      lifetime: info.lifetime, expired: info.expired, source: info.source, joinedAt: '', lastSignIn: '',
    });
  });
  const counts = { all: rows.length, basic: 0, standard: 0, premium: 0, max: 0, none: 0 };
  rows.forEach(row => { if (counts[row.tier] === undefined) counts[row.tier] = 0; counts[row.tier] += 1; });
  const filtered = wanted && wanted !== 'all' ? rows.filter(row => row.tier === wanted) : rows;
  filtered.sort((a, b) => {
    const diff = tierRankOf(b.tier) - tierRankOf(a.tier);
    if (diff) return diff;
    return String(b.startedAt || '').localeCompare(String(a.startedAt || ''));
  });
  return { ok: true, items: filtered, counts, tiers: TIERS.map(tier => ({ tier, label: TIER_LABELS[tier] })) };
});

exports.updateAssifitMemberTier = onCall({ region: 'asia-northeast3' }, async (request) => {
  const who = await requireOperator(request);
  let targetUid = String(request.data?.uid || '').trim();
  const targetEmail = String(request.data?.email || '').trim().toLowerCase();
  if (!targetUid) {
    if (!targetEmail) throw new HttpsError('invalid-argument', '등급을 바꿀 회원을 골라 주세요.');
    try {
      const user = await admin.auth().getUserByEmail(targetEmail);
      targetUid = user.uid;
    } catch (error) {
      throw new HttpsError('not-found', '해당 이메일로 가입한 계정을 찾지 못했습니다.');
    }
  }
  const tier = normalizeTier(request.data?.tier);
  const monthsRaw = String(request.data?.months || (tierIsMonthly(tier) ? '1' : '')).trim().toLowerCase();
  if (tierIsMonthly(tier) && monthsRaw !== 'lifetime' && !PERIOD_MONTHS[monthsRaw]) {
    throw new HttpsError('invalid-argument', '이용 기간을 1개월·3개월·6개월·12개월·평생 중에서 골라 주세요.');
  }
  const lifetime = !tierIsMonthly(tier) || monthsRaw === 'lifetime';
  const months = tierIsMonthly(tier) && !lifetime ? PERIOD_MONTHS[monthsRaw] : null;
  const ref = admin.firestore().collection(BASIC_ENTITLEMENT_COLLECTION).doc(targetUid);
  const snap = await ref.get();
  const current = snap.exists ? (snap.data() || {}) : {};
  const sameTier = snap.exists && entitlementTier(current) === tier;
  const currentStart = entitlementStartMillis(current);
  const currentExpire = entitlementExpireMillis(current);
  const started = sameTier && currentStart ? new Date(currentStart) : new Date();
  const base = sameTier && currentExpire ? Math.max(Date.now(), currentExpire) : Date.now();
  const expires = lifetime ? null : addMonthsFrom(new Date(base), months || 1);
  await ref.set({
    active: true,
    uid: targetUid,
    tier,
    lifetime,
    startedAt: admin.firestore.Timestamp.fromDate(started),
    expiresAt: expires ? admin.firestore.Timestamp.fromDate(expires) : null,
    source: current.source || 'admin',
    tierUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
    tierUpdatedBy: who,
    email: current.email || targetEmail || null,
    name: current.name || null,
  }, { merge: true });
  const saved = await ref.get();
  const info = accountInfoFor({ uid: targetUid, email: targetEmail, name: null, data: saved.data() || {}, operator: false });
  return { ok: true, member: info, months: lifetime ? 'lifetime' : months };
});

exports.listAssifitOperators = onCall({ region: 'asia-northeast3' }, async (request) => {
  await requirePurchaseAdmin(request);
  const snap = await admin.firestore().collection(OPERATOR_COLLECTION).get();
  const extra = snap.docs.map(doc => {
    const data = doc.data() || {};
    return { email: String(data.email || doc.id || '').toLowerCase(), active: data.active !== false, addedAt: seoulDateOf(data.addedAt) };
  }).filter(item => item.email);
  return { ok: true, items: [{ email: PURCHASE_ADMIN_EMAIL, active: true, addedAt: '', owner: true }, ...extra] };
});

exports.setAssifitOperator = onCall({ region: 'asia-northeast3' }, async (request) => {
  const who = await requireOperator(request);
  const email = String(request.data?.email || '').trim().toLowerCase();
  const active = request.data?.active !== false;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpsError('invalid-argument', '이메일 형식을 확인해 주세요.');
  if (email === PURCHASE_ADMIN_EMAIL) throw new HttpsError('failed-precondition', '기본 운영자 계정은 바꿀 수 없습니다.');
  await admin.firestore().collection(OPERATOR_COLLECTION).doc(email).set({
    email, active, addedBy: who, addedAt: admin.firestore.FieldValue.serverTimestamp(),
  }, { merge: true });
  return { ok: true, email, active };
});

exports.listAssifitOrders = onCall({ region: 'asia-northeast3' }, async (request) => {
  await requireOperator(request);
  const limit = Math.min(200, Math.max(1, Number(request.data?.limit || 100)));
  const snap = await admin.firestore().collection(ORDERS).orderBy('createdAt', 'desc').limit(limit).get();
  const items = snap.docs.map(doc => {
    const data = doc.data() || {};
    return {
      paymentId: data.paymentId || doc.id,
      name: data.name || '',
      email: data.email || '',
      amount: Number(data.amount || 0),
      status: data.status || 'pending',
      kind: data.kind || 'basic',
      tier: data.tier || '',
      months: data.months || null,
      referralCode: data.referralCode || '',
      at: seoulDateTime(data.paidAt || data.createdAt),
      payMethod: data.pgPayMethod || '',
    };
  });
  const paid = items.filter(item => item.status === 'paid');
  const totals = { paid: paid.reduce((sum, item) => sum + item.amount, 0), count: paid.length, pending: items.filter(item => item.status === 'pending').length };
  return { ok: true, items, totals };
});

exports.prepareAssifitTierPayment = onCall({ region: 'asia-northeast3' }, async request => {
  const uid = requireBasicAccount(request);
  const tier = normalizeTier(request.data?.tier);
  if (!tierIsMonthly(tier)) throw new HttpsError('invalid-argument', '월 구독 등급을 골라 주세요.');
  if (PLAN_OPEN_FOR_SALE[tier] !== true) {
    throw new HttpsError('failed-precondition', TIER_LABELS[tier] + ' 월 구독은 오픈 예정입니다. 지금은 스탠다드 월 구독을 이용해 주세요.');
  }
  const { prices } = await readPlanPrices();
  const amount = Number(prices[tier] || 0);
  if (!amount) throw new HttpsError('failed-precondition', TIER_LABELS[tier] + ' 월 구독 가격이 아직 정해지지 않았습니다. 문의해 주세요.');
  const priceId = tier === 'standard' ? PADDLE_PRICES.standardMonthly : '';
  if (!priceId || PADDLE_PRICE_AMOUNTS[priceId] !== amount) {
    throw new HttpsError('failed-precondition', '월 구독 가격이 결제 상품과 일치하지 않습니다. 고객센터로 문의해 주세요.');
  }
  const mine = await readBasicEntitlement(uid);
  if (tierRankOf(tier) < tierRankOf(entitlementTier(mine))) {
    throw new HttpsError('failed-precondition', '이미 더 높은 등급을 사용 중입니다.');
  }
  if (mine && mine.active === true && entitlementTier(mine) === tier) {
    const currentExpire = entitlementExpireMillis(mine);
    if (mine.lifetime === true || !currentExpire || currentExpire > Date.now()) {
      throw new HttpsError('failed-precondition', TIER_LABELS[tier] + ' 월 구독을 이미 이용 중입니다.');
    }
  }
  const email = String(request.auth.token.email || '').toLowerCase();
  const name = String((request.data && request.data.buyerName) || '').trim().slice(0, 60) || requestDisplayName(request, '');
  const returnTo = normalizePaddleReturnTo(request.data && request.data.returnTo);
  const paymentId = `asft-${uid.slice(0, 10)}-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`.slice(0, 40);
  const orderName = `어시핏 ${TIER_LABELS[tier]} 월 구독`;
  await referralDb().collection(ORDERS).doc(paymentId).set({
    paymentId, uid, email: email || null, name: name || null,
    kind: 'tier', tier, months: 1, amount, orderName, currency: 'KRW',
    gateway: 'paddle', paddlePriceId: priceId, returnTo,
    status: 'pending',
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });
  return {
    ok: true,
    paymentId,
    priceId,
    amount,
    tier,
    tierLabel: TIER_LABELS[tier],
    months: 1,
    orderName,
    currency: 'KRW',
    gateway: 'paddle',
    checkoutUrl: buildPaddleCheckoutUrl({ orderId: paymentId, priceId, email, name, returnTo }),
  };
});

exports.completeAssifitTierPayment = onCall({ region: 'asia-northeast3', secrets: [PADDLE_API_KEY] }, async request => {
  const uid = requireBasicAccount(request);
  const paymentId = String((request.data && request.data.paymentId) || '').trim();
  if (!/^[A-Za-z0-9_-]{6,40}$/.test(paymentId)) throw new HttpsError('invalid-argument', '주문 번호가 올바르지 않습니다.');
  const transactionId = String((request.data && request.data.transactionId) || '').trim();
  const orderRef = referralDb().collection(ORDERS).doc(paymentId);
  const orderSnap = await orderRef.get();
  if (!orderSnap.exists) throw new HttpsError('not-found', '주문 정보를 찾을 수 없습니다.');
  const order = orderSnap.data() || {};
  if (order.uid !== uid) throw new HttpsError('permission-denied', '본인 주문만 확인할 수 있습니다.');
  const tier = normalizeTier(order.tier);
  if (order.kind !== 'tier' || !tierIsMonthly(tier)) throw new HttpsError('failed-precondition', '월 구독 주문이 아닙니다.');
  if (order.gateway !== 'paddle') {
    return { ok: true, active: false, legacy: true };
  }
  if (order.status === 'paid') {
    const ent = await readBasicEntitlement(uid);
    return { ok: true, already: true, ...accountInfoFor({ uid, email: order.email, name: order.name, data: ent, operator: false }) };
  }
  if (!/^txn_[a-z0-9]{10,40}$/i.test(transactionId)) {
    return { ok: true, active: false, pending: true };
  }

  let txn = null;
  try {
    txn = await paddleApi(`/transactions/${encodeURIComponent(transactionId)}`);
  } catch (error) {
    if (error.code === 'PADDLE_API_KEY_MISSING') {
      return { ok: true, active: false, pending: true };
    }
    console.error('paddle tier transaction lookup failed', error.code || '', error.message || '');
    if (error.status === 404) throw new HttpsError('failed-precondition', '결제 정보를 찾지 못했습니다. 잠시 후 다시 시도해 주세요.');
    throw new HttpsError('unavailable', '결제 정보를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.');
  }
  if (!txn || String(txn.id || '') !== transactionId) throw new HttpsError('failed-precondition', '결제 정보가 일치하지 않습니다.');
  const custom = txn.custom_data && typeof txn.custom_data === 'object' ? txn.custom_data : {};
  if (String(custom.order_id || '') !== paymentId) throw new HttpsError('failed-precondition', '이 주문의 결제가 아닙니다.');
  const match = paddleTransactionMatchesOrder(txn, order);
  if (!match.ok) throw new HttpsError('failed-precondition', '결제 정보가 주문과 일치하지 않습니다. (' + match.reason + ')');

  const subscriptionId = String(txn.subscription_id || '');
  let subscription = null;
  if (subscriptionId) {
    try { subscription = await paddleApi(`/subscriptions/${encodeURIComponent(subscriptionId)}`); } catch (error) { subscription = null; }
    if (!subscription) subscription = { id: subscriptionId, status: 'active', customer_id: txn.customer_id || null };
  }
  const outcome = await fulfillAssifitPaddleTierOrder(paymentId, txn, subscription);
  await rememberPaddleSubscription({ subscriptionId, uid, orderId: paymentId, order, subscription, txn });
  const ent = await readBasicEntitlement(uid);
  return {
    ok: true,
    already: Boolean(outcome.already),
    ...accountInfoFor({ uid, email: order.email, name: order.name, data: ent, operator: false }),
    changed: !outcome.already,
  };
});

/* ------------------------------------------------------------------
 * Paddle Billing 웹훅
 *  - URL : https://asia-northeast3-makeupsuri-auth-test-16e83.cloudfunctions.net/assifitPaddleWebhook
 *  - 구독 이벤트 : transaction.completed, subscription.created, subscription.activated,
 *                  subscription.updated, subscription.past_due, subscription.paused, subscription.canceled
 *  - Paddle-Signature(ts, h1) 를 rawBody 로 HMAC-SHA256 검증한다. 실패는 401, 처리 실패는 500(Paddle 재시도).
 *  - event_id 중복은 assifitPaddleEvents/{event_id} 로 걸러 두 번 지급하지 않는다.
 * ------------------------------------------------------------------ */
exports.assifitPaddleWebhook = onRequest(
  { region: 'asia-northeast3', secrets: [PADDLE_WEBHOOK_SECRET, PADDLE_API_KEY], maxInstances: 10 },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ ok: false, error: 'POST only' });
      return;
    }
    const secret = paddleSecretValue(PADDLE_WEBHOOK_SECRET);
    if (!secret) {
      console.error('assifitPaddleWebhook: PADDLE_WEBHOOK_SECRET is not configured');
      res.status(500).json({ ok: false, error: 'webhook secret not configured' });
      return;
    }
    const signature = req.headers && (req.headers['paddle-signature'] || req.headers['Paddle-Signature']);
    const rawBody = req.rawBody || (Buffer.isBuffer(req.body) ? req.body : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {}), 'utf8'));
    if (!verifyPaddleSignature(rawBody, signature, secret)) {
      res.status(401).json({ ok: false, error: 'invalid signature' });
      return;
    }
    let event = null;
    try { event = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody || '{}')); } catch (error) { event = null; }
    if (!event || !event.event_id || !event.event_type) {
      res.status(400).json({ ok: false, error: 'invalid payload' });
      return;
    }
    const eventId = String(event.event_id);
    if (!/^[A-Za-z0-9_-]{6,80}$/.test(eventId)) {
      res.status(400).json({ ok: false, error: 'invalid event id' });
      return;
    }
    const type = String(event.event_type);
    const db = referralDb();
    const eventRef = db.collection(PADDLE_EVENTS).doc(eventId);
    try {
      const existing = await eventRef.get();
      if (existing.exists) {
        const status = String((existing.data() || {}).status || '');
        if (status === 'processed' || status === 'review' || status === 'ignored') {
          res.status(200).json({ ok: true, duplicate: true, status });
          return;
        }
      }
      await eventRef.set({
        eventId,
        eventType: type,
        occurredAt: event.occurred_at || null,
        status: 'processing',
        receivedAt: admin.firestore.FieldValue.serverTimestamp(),
      }, { merge: true });

      const data = event.data && typeof event.data === 'object' ? event.data : {};
      let outcome = { status: 'ignored', reason: 'unhandled_event' };
      if (type === 'transaction.completed') {
        outcome = await processPaddleTransactionCompleted(data);
      } else if (type.startsWith('subscription.')) {
        const synced = await syncAssifitPaddleSubscription(data, type);
        outcome = synced.handled
          ? { status: 'processed', uid: synced.uid, reason: synced.note || null, subscriptionId: synced.subId }
          : { status: 'ignored', reason: synced.reason || 'subscription_not_linked', subscriptionId: synced.subId || null };
      }

      const record = {
        eventId,
        eventType: type,
        status: outcome.status,
        reason: outcome.reason || null,
        orderId: outcome.orderId || null,
        uid: outcome.uid || null,
        transactionId: outcome.transactionId || null,
        subscriptionId: outcome.subscriptionId || null,
        processedAt: admin.firestore.FieldValue.serverTimestamp(),
      };
      await eventRef.set(record, { merge: true });
      if (outcome.status === 'review') {
        await db.collection(PADDLE_REVIEWS).doc(eventId).set({
          ...record,
          eventType: type,
          occurredAt: event.occurred_at || null,
          transaction: type === 'transaction.completed' ? data : null,
          subscription: type.startsWith('subscription.') ? data : null,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        }, { merge: true });
      }
      res.status(200).json({ ok: true, status: outcome.status });
    } catch (error) {
      console.error('assifitPaddleWebhook failed', eventId, error);
      try {
        await eventRef.set({
          eventId,
          eventType: type,
          status: 'failed',
          error: String((error && error.message) || error).slice(0, 500),
          failedAt: admin.firestore.FieldValue.serverTimestamp(),
        }, { merge: true });
      } catch (ignored) { /* 기록 실패는 무시하고 500 으로 Paddle 재시도를 유도한다 */ }
      res.status(500).json({ ok: false, error: 'webhook processing failed' });
    }
  }
);
