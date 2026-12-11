// Firebase layer for 우리집 냉동실.
// The app was written against a small Firestore-like API (collection/doc/get/set/delete/onSnapshot).
// This file gives it that API on real Firestore, with every family's data under households/{hid}.
import { initializeApp } from 'firebase/app';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator,
  doc, collection, setDoc, getDoc, deleteDoc, updateDoc, onSnapshot, increment
} from 'firebase/firestore';
import { getAuth, signInAnonymously, onAuthStateChanged, connectAuthEmulator } from 'firebase/auth';
import { getMessaging, getToken, deleteToken, isSupported } from 'firebase/messaging';

const cfg = window.FIREBASE_CONFIG;
let fs = null, auth = null, appRef = null;
if (cfg && cfg.projectId) {
  const app = initializeApp(cfg);
  appRef = app;
  let cache;
  try { cache = persistentLocalCache({ tabManager: persistentMultipleTabManager() }); } catch (e) { cache = undefined; }
  fs = initializeFirestore(app, cache ? { localCache: cache } : {});
  auth = getAuth(app);
  if (window.FZ_EMULATOR) {
    connectFirestoreEmulator(fs, '127.0.0.1', 8080);
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  }
}

const wrapDoc = s => ({ id: s.id, exists: s.exists(), data: () => s.data(), metadata: s.metadata });
const wrapQuery = s => ({ docs: s.docs.map(wrapDoc), metadata: s.metadata });
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const hash = s => { let h = 5381; for (const c of s) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h.toString(36); };

let uid = null, hid = null, myName = '';

// app paths -> Firestore paths
function mapPath(p) {
  if (p.startsWith('data/users/')) { const [u, ...more] = p.slice(11).split('/'); return ['users', u, 'private', ...more].join('/'); }
  if (p === 'requests' || p.startsWith('requests/')) return p.replace(/^requests/, 'feedback');
  if (p === 'misses' || p.startsWith('misses/')) return p;
  if (p === 'households' || p.startsWith('households/')) return p;
  return 'households/' + hid + '/' + p;
}
function dref(path) {
  const r = doc(fs, path);
  return {
    get: async () => wrapDoc(await getDoc(r)),
    set: v => setDoc(r, v),
    delete: () => deleteDoc(r),
    onSnapshot: (cb, err) => onSnapshot(r, s => cb(wrapDoc(s)), err || (() => {}))
  };
}
function cref(path) {
  return {
    doc: id => dref(path + '/' + id),
    onSnapshot: (cb, err) => onSnapshot(collection(fs, path), s => cb(wrapQuery(s)), err || (() => {}))
  };
}
const db = { collection: p => cref(mapPath(p)), doc: p => dref(mapPath(p)) };

function signIn() {
  return new Promise((res, rej) => {
    const un = onAuthStateChanged(auth, async u => {
      if (u) { un(); res(u); return; }
      try { await signInAnonymously(auth); } catch (e) { un(); rej(e); }
    });
  });
}
function keepInUrl() {
  const u = new URL(location.href);
  if (u.searchParams.get('h') !== hid) { u.searchParams.set('h', hid); history.replaceState(null, '', u.pathname + u.search + u.hash); }
}

// Works out who this is and which freezer they belong to.
// Returns {state:'ready'} or {state:'create'} / {state:'join'} when the app must ask for a name first.
async function start() {
  if (!fs) return { state: 'offline' };
  const user = await signIn();
  uid = user.uid;
  const linked = new URL(location.href).searchParams.get('h');
  let saved = null;
  try { const s = await getDoc(doc(fs, 'users', uid)); saved = s.exists() ? s.data() : null; } catch (e) { saved = null; }
  myName = (saved && saved.name) || '';
  const want = linked || (saved && saved.household) || null;
  if (!want) return { state: 'create', uid };
  try {
    const h = await getDoc(doc(fs, 'households', want));
    if (h.exists() && h.data().members && h.data().members[uid]) {
      hid = want; keepInUrl();
      if (!saved || saved.household !== hid) await setDoc(doc(fs, 'users', uid), { household: hid, name: myName || h.data().members[uid].name || '' });
      if (!myName) myName = h.data().members[uid].name || '';
      return { state: 'ready', uid, hid };
    }
  } catch (e) { /* not a member yet: reading is refused */ }
  if (linked) { hid = linked; return { state: 'join', uid }; }
  return { state: 'create', uid };
}
async function create(name) {
  myName = String(name || '').trim().slice(0, 12) || '나';
  const ref = doc(collection(fs, 'households'));
  const now = Date.now();
  await setDoc(ref, { members: { [uid]: { name: myName, at: now } }, createdAt: now, lastActive: now });
  hid = ref.id;
  await setDoc(doc(fs, 'users', uid), { household: hid, name: myName });
  keepInUrl();
  return hid;
}
async function join(name) {
  myName = String(name || '').trim().slice(0, 12) || '가족';
  await updateDoc(doc(fs, 'households', hid), { ['members.' + uid]: { name: myName, at: Date.now() } });
  await setDoc(doc(fs, 'users', uid), { household: hid, name: myName });
  keepInUrl();
  return hid;
}
async function rename(name) {
  myName = String(name || '').trim().slice(0, 12) || myName;
  await updateDoc(doc(fs, 'households', hid), { ['members.' + uid + '.name']: myName });
  await setDoc(doc(fs, 'users', uid), { household: hid, name: myName });
}
function onHousehold(cb) { return onSnapshot(doc(fs, 'households', hid), s => cb(s.exists() ? s.data() : null), () => {}); }
// a daily tally per family, so the test can show who still uses it in week 2
function activity(kind) {
  if (!hid) return;
  updateDoc(doc(fs, 'households', hid), { ['activity.' + today() + '.' + kind]: increment(1), lastActive: Date.now() }).catch(() => {});
}
function logMiss(name) {
  const n = String(name || '').trim().slice(0, 40); if (!n) return;
  setDoc(doc(fs, 'misses', 'm' + hash(n.replace(/\s+/g, '').toLowerCase())), { name: n, count: increment(1), at: Date.now() }, { merge: true }).catch(() => {});
}
async function isOperator() {
  try { const s = await getDoc(doc(fs, 'ops', 'config')); return s.exists() && Array.isArray(s.data().operators) && s.data().operators.includes(uid); } catch (e) { return false; }
}
function watchHouseholds(cb) { return onSnapshot(collection(fs, 'households'), s => cb(s.docs.map(d => Object.assign({ id: d.id }, d.data()))), () => {}); }

// ---- daily "곧 녹아요" notifications ----
// iPhone: only a Home Screen web app may ask, and only after a tap. Android/desktop: any browser with Web Push.
const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
async function pushState() {
  if (!fs || !uid) return { can: false, why: 'offline' };
  if (isIOS() && !standalone()) return { can: false, why: 'ios-home' };
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return { can: false, why: 'unsupported' };
  let ok = false; try { ok = await isSupported(); } catch (e) { ok = false; }
  if (!ok) return { can: false, why: 'unsupported' };
  let saved = {};
  try { const s = await getDoc(doc(fs, 'users', uid, 'private', 'push')); saved = s.exists() ? s.data() : {}; } catch (e) { saved = {}; }
  return { can: true, on: !!saved.on && Notification.permission === 'granted', day: Number.isInteger(saved.day) ? saved.day : 0, hour: Number.isInteger(saved.hour) ? saved.hour : 17, denied: Notification.permission === 'denied' };
}
async function enablePush(day, hour) {
  // each step is named so a failure says where it stopped
  let stage = 'permission';
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return { ok: false, why: perm === 'denied' ? 'denied' : 'dismissed' };
    stage = 'sw';
    const reg = await navigator.serviceWorker.register('sw.js');
    await Promise.race([navigator.serviceWorker.ready, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 15000))]);
    stage = 'token';
    const token = await getToken(getMessaging(appRef), { vapidKey: window.FIREBASE_VAPID, serviceWorkerRegistration: reg });
    if (!token) return { ok: false, why: 'token', code: 'empty' };
    stage = 'save';
    await setDoc(doc(fs, 'users', uid, 'private', 'push'), { on: true, day, hour, household: hid, tokens: { [token]: Date.now() } }, { merge: true });
    try { await reg.showNotification('알림이 켜졌어요', { body: '매주 ' + dayLabel(day) + ' ' + hourLabel(hour) + '에 일주일 안에 먹어야 할 음식을 알려 드릴게요', icon: 'icons/app-192.png', tag: 'hello' }); } catch (e) {}
    return { ok: true };
  } catch (e) {
    return { ok: false, why: stage, code: String((e && (e.code || e.message)) || e).slice(0, 90) };
  }
}
async function setPushTime(patch) { await setDoc(doc(fs, 'users', uid, 'private', 'push'), patch, { merge: true }); }
const dayLabel = d => '일월화수목금토'[d] + '요일';
async function disablePush() {
  await setDoc(doc(fs, 'users', uid, 'private', 'push'), { on: false }, { merge: true });
  try { await deleteToken(getMessaging(appRef)); } catch (e) {}
}
function hourLabel(h) { return ({ 8: '아침 8시', 12: '낮 12시', 17: '저녁 5시', 21: '밤 9시' })[h] || (h < 12 ? '오전 ' + h + '시' : '오후 ' + (h - 12) + '시'); }

function inviteUrl() { const u = new URL(location.href); u.hash = ''; u.search = '?h=' + hid; return u.toString(); }

window.FZ = {
  ready: !!fs, db, start, pushState, enablePush, disablePush, setPushTime, hourLabel, dayLabel, create, join, rename, onHousehold, activity, logMiss, isOperator, watchHouseholds, inviteUrl,
  get uid() { return uid; }, get hid() { return hid; }, get name() { return myName; }
};
