const crypto = require('crypto');
const { onCall, onRequest, HttpsError } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const admin = require('firebase-admin');
const PopBill = require('popbill');

admin.initializeApp();

const POPBILL_LINK_ID = defineSecret('POPBILL_LINK_ID');
const POPBILL_SECRET_KEY = defineSecret('POPBILL_SECRET_KEY');
const POPBILL_CORP_NUM = defineSecret('POPBILL_CORP_NUM');
const POPBILL_SENDER = defineSecret('POPBILL_SENDER');

exports.sendAssifitSms = onCall(
  { region: 'asia-northeast3', secrets: [POPBILL_LINK_ID, POPBILL_SECRET_KEY, POPBILL_CORP_NUM, POPBILL_SENDER] },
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

    PopBill.config({
      LinkID: POPBILL_LINK_ID.value(), SecretKey: POPBILL_SECRET_KEY.value(),
      IsTest: true, IPRestrictOnOff: false, UseStaticIP: false, UseLocalTimeYN: true
    });
    const messageService = PopBill.MessageService();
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
      const result = await new Promise((resolve, reject) => {
        messageService.sendXMS(
          POPBILL_CORP_NUM.value(), POPBILL_SENDER.value(), normalized, '', String(subject).slice(0, 32),
          String(message), reserveDT, false, '화장수리', stableRequestNum, '',
          (receiptNum) => resolve({ receiptNum }), (error) => reject(error)
        );
      });
      await admin.firestore().collection('messageLogs').doc(stableRequestNum).set({
        uid: request.auth.uid, type: 'xms', receiver: normalized, reserveDT: reserveDT || null,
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
  secrets: [POPBILL_LINK_ID, POPBILL_SECRET_KEY, POPBILL_CORP_NUM, POPBILL_SENDER],
};

function setupPopbill() {
  PopBill.config({
    LinkID: POPBILL_LINK_ID.value(), SecretKey: POPBILL_SECRET_KEY.value(),
    IsTest: true, IPRestrictOnOff: false, UseStaticIP: false, UseLocalTimeYN: true,
  });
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
  setupPopbill();
  if (payload.channel === 'ATA') {
    const service = PopBill.KakaoService();
    return new Promise((resolve, reject) => service.sendATS_one(
      POPBILL_CORP_NUM.value(), payload.templateCode, POPBILL_SENDER.value(), payload.message,
      payload.subject, payload.message, payload.fallbackSms ? 'C' : '', payload.reserveDT,
      payload.receiver, payload.receiverName, requestNum, null, '', '',
      (receiptNum) => resolve({ receiptNum }), (error) => reject(error),
    ));
  }
  const service = PopBill.MessageService();
  return new Promise((resolve, reject) => service.sendXMS(
    POPBILL_CORP_NUM.value(), POPBILL_SENDER.value(), payload.receiver, payload.receiverName,
    payload.subject, payload.message, payload.reserveDT, false, '화장수리', requestNum, '',
    (receiptNum) => resolve({ receiptNum }), (error) => reject(error),
  ));
}

async function cancelPopbill(channel, requestNum) {
  setupPopbill();
  const service = channel === 'ATA' ? PopBill.KakaoService() : PopBill.MessageService();
  return new Promise((resolve, reject) => service.cancelReserveRN(
    POPBILL_CORP_NUM.value(), requestNum, '',
    (result) => resolve(result || { cancelled: true }), (error) => reject(error),
  ));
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
  for (const doc of old.docs) {
    const previous = doc.data();
    if (previous.status === 'accepted' && previous.requestNum) {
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
        channel: payload.channel, receiver: payload.receiver, reserveDT: payload.reserveDT,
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
    return { ok: true, result };
  } catch (error) {
    throw new HttpsError('internal', '예약발송 취소에 실패했습니다.', { code: error.code || null });
  }
});

const PURCHASE_ADMIN_EMAIL = 'makeupsuri0308@gmail.com';
const PURCHASE_COLLECTION = 'assifitPurchaseCodes';
function hashValue(value) {
  return crypto.createHash('sha256').update(String(value || '').trim().toLowerCase()).digest('hex');
}
function requirePurchaseAdmin(request) {
  const email = String(request.auth?.token?.email || '').toLowerCase();
  if (!request.auth || email !== PURCHASE_ADMIN_EMAIL) throw new HttpsError('permission-denied', '관리자 계정만 사용할 수 있습니다.');
}
function normalizePurchaseCode(value) {
  return String(value || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 64);
}
function randomPurchaseCode() {
  return crypto.randomBytes(9).toString('hex').toUpperCase().match(/.{1,6}/g).join('-');
}
exports.generateAssifitPurchaseCodes = onCall({ region: 'asia-northeast3' }, async (request) => {
  requirePurchaseAdmin(request);
  const count = Math.min(100, Math.max(1, Number(request.data?.count || 1)));
  const maxDeviceChanges = Math.min(5, Math.max(0, Number(request.data?.maxDeviceChanges ?? 1)));
  const batch = admin.firestore().batch();
  const codes = [];
  for (let i = 0; i < count; i += 1) {
    const code = randomPurchaseCode();
    codes.push(code);
    batch.set(admin.firestore().collection(PURCHASE_COLLECTION).doc(code), {
      code, deviceHash: null, contactHash: null, devices: [], maxDevices: 2,
      changesUsed: 0, maxDeviceChanges, active: true, recipientName: '', memo: '',
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
  }
  await batch.commit();
  return { ok: true, codes };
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
  requirePurchaseAdmin(request);
  const snap = await admin.firestore().collection(PURCHASE_COLLECTION).orderBy('createdAt', 'desc').limit(200).get();
  return { ok: true, items: snap.docs.map(doc => ({ id: doc.id, ...doc.data(), deviceCount: Array.isArray(doc.data().devices) ? doc.data().devices.length : (doc.data().deviceHash ? 1 : 0), maxDevices: Number(doc.data().maxDevices || 2), createdAt: doc.data().createdAt?.toDate?.()?.toISOString() || null })) };
});
exports.resetAssifitPurchaseDevice = onCall({ region: 'asia-northeast3' }, async (request) => {
  requirePurchaseAdmin(request);
  const code = normalizePurchaseCode(request.data?.code);
  if (!code) throw new HttpsError('invalid-argument', '구매 코드가 필요합니다.');
  await admin.firestore().collection(PURCHASE_COLLECTION).doc(code).update({ deviceHash: null, contactHash: null, devices: [], lastResetAt: admin.firestore.FieldValue.serverTimestamp() });
  return { ok: true };
});
exports.updateAssifitPurchaseCodeNote = onCall({ region: 'asia-northeast3' }, async (request) => {
  requirePurchaseAdmin(request);
  const code = normalizePurchaseCode(request.data?.code);
  if (!code) throw new HttpsError('invalid-argument', '구매 코드가 필요합니다.');
  const recipientName = String(request.data?.recipientName || '').trim().slice(0, 100);
  const memo = String(request.data?.memo || '').trim().slice(0, 500);
  await admin.firestore().collection(PURCHASE_COLLECTION).doc(code).update({
    recipientName,
    memo,
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  });
  return { ok: true };
});
exports.deleteAssifitPurchaseCode = onCall({ region: 'asia-northeast3' }, async (request) => {
  requirePurchaseAdmin(request);
  const code = normalizePurchaseCode(request.data?.code);
  if (!code) throw new HttpsError('invalid-argument', '구매 코드가 필요합니다.');
  await admin.firestore().collection(PURCHASE_COLLECTION).doc(code).delete();
  return { ok: true };
});
exports.addAssifitDeviceChange = onCall({ region: 'asia-northeast3' }, async (request) => {
  requirePurchaseAdmin(request);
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
  return { active: snap.exists && snap.data()?.active === true, uid };
});
exports.redeemAssifitGiftCode = onCall({ region: 'asia-northeast3' }, async (request) => {
  const uid = requireBasicAccount(request), code = normalizePurchaseCode(request.data?.code);
  if (!code) throw new HttpsError('invalid-argument', '선물코드를 입력해 주세요.');
  const codeRef = admin.firestore().collection(PURCHASE_COLLECTION).doc(code);
  const entitlementRef = admin.firestore().collection(BASIC_ENTITLEMENT_COLLECTION).doc(uid);
  return admin.firestore().runTransaction(async tx => {
    const codeSnap = await tx.get(codeRef), entitlementSnap = await tx.get(entitlementRef);
    if (!codeSnap.exists || codeSnap.data()?.active !== true) throw new HttpsError('not-found', '유효하지 않거나 이미 사용된 선물코드입니다.');
    if (entitlementSnap.exists && entitlementSnap.data()?.active === true) return { active: true, status: 'already-owned' };
    tx.set(entitlementRef, { active: true, source: 'gift', giftCode: code, uid, grantedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
    tx.update(codeRef, { active: false, redeemedByUid: uid, redeemedAt: admin.firestore.FieldValue.serverTimestamp() });
    return { active: true, status: 'redeemed' };
  });
});

exports.getAssifitBasicSharedStateByUser = onCall({ region: 'asia-northeast3' }, async (request) => {
  const uid = requireBasicAccount(request);
  const ent = await admin.firestore().collection(BASIC_ENTITLEMENT_COLLECTION).doc(uid).get();
  if (!ent.exists || ent.data()?.active !== true) throw new HttpsError('permission-denied', '베이직 이용권이 필요합니다.');
  const snap = await admin.firestore().collection(BASIC_SHARED_COLLECTION).doc(uid).get();
  return { ok: true, state: snap.exists ? (snap.data()?.state || {}) : {} };
});
exports.setAssifitBasicSharedStateByUser = onCall({ region: 'asia-northeast3' }, async (request) => {
  const uid = requireBasicAccount(request);
  const ent = await admin.firestore().collection(BASIC_ENTITLEMENT_COLLECTION).doc(uid).get();
  if (!ent.exists || ent.data()?.active !== true) throw new HttpsError('permission-denied', '베이직 이용권이 필요합니다.');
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
  requirePurchaseAdmin(request);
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
      status: d.status || 'new',
      memo: d.memo || '',
      source: d.source || '',
      createdAt: d.createdAt?.toDate?.()?.toISOString() || null,
      resolvedAt: d.resolvedAt?.toDate?.()?.toISOString() || null
    };
  });
  return { ok: true, items, newCount: items.filter(x => x.status === 'new').length };
});

exports.updateAssifitInquiryStatus = onCall({ region: 'asia-northeast3' }, async (request) => {
  requirePurchaseAdmin(request);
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
  if (request.data?.memo !== undefined) patch.memo = String(request.data.memo || '').trim().slice(0, 1000);
  await admin.firestore().collection(INQUIRY_COLLECTION).doc(id).update(patch);
  return { ok: true, id, status };
});