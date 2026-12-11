// Weekly "이번 주에 먹어야 할 음식" message, run every hour by GitHub Actions.
// Each person picks a weekday and an hour; on that day, from that hour on, they get one message
// listing what in their family freezer runs out within 7 days (or already has). Nothing due, nothing sent.
// The Actions log of a public repository is public: it gets counts only, never names or foods.
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue, FieldPath } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';

const DRY = process.env.DRY_RUN === '1';      // print instead of sending (local testing)
const FORCE = process.env.FORCE === '1';      // send now to everyone who has notifications on
const WINDOW = 7;                             // days ahead
const APP_URL = process.env.APP_URL || 'https://ghoonie.github.io/freezer/';

if (process.env.FIRESTORE_EMULATOR_HOST) initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'demo-freezer' });
else initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const db = getFirestore();

// Korea time; NOW=2026-12-13T17 lets a test pretend
const kst = process.env.NOW ? new Date(process.env.NOW + ':00:00Z') : new Date(Date.now() + 9 * 3600e3);
const today = kst.toISOString().slice(0, 10), weekday = kst.getUTCDay(), hour = kst.getUTCHours();
const daysLeft = exp => Math.round((Date.parse(exp + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 864e5);
const label = d => d < 0 ? '기한 지남' : d === 0 ? '오늘까지' : 'D-' + d;

function message(items) {
  const due = items.filter(i => !i.sample && /^\d{4}-\d{2}-\d{2}$/.test(i.exp || ''))
    .map(i => ({ name: String(i.name || '').slice(0, 20), d: daysLeft(i.exp) }))
    .filter(x => x.d <= WINDOW).sort((a, b) => a.d - b.d);
  if (!due.length) return null;
  const shown = due.slice(0, 4).map(x => `${x.name}(${label(x.d)})`).join(', ');
  return { title: `이번 주에 먹어야 할 음식 ${due.length}개`, body: shown + (due.length > 4 ? ` 외 ${due.length - 4}개` : '') };
}

const counts = { people: 0, sent: 0, nothingDue: 0, tokensRemoved: 0, failed: 0 };
const households = new Map();
const users = await db.collection('users').get();
for (const u of users.docs) {
  const pushRef = db.doc(`users/${u.id}/private/push`);
  const ps = await pushRef.get();
  if (!ps.exists) continue;
  const p = ps.data();
  const tokens = Object.keys(p.tokens || {});
  if (!p.on || !tokens.length) continue;
  const day = Number.isInteger(p.day) ? p.day : 0, at = Number.isInteger(p.hour) ? p.hour : 17;
  // from the chosen hour on, so a late or skipped run still delivers the same day
  if (!FORCE && !(weekday === day && hour >= at && p.lastSent !== today)) continue;
  const hid = u.data().household || p.household;
  if (!hid) continue;
  counts.people++;
  if (!households.has(hid)) households.set(hid, (await db.collection(`households/${hid}/items`).get()).docs.map(d => d.data()));
  let msg = message(households.get(hid));
  if (!msg) {
    counts.nothingDue++;
    // a manual test run still sends something, so delivery can be checked on an empty week
    if (FORCE) msg = { title: '시험 알림', body: '알림이 잘 와요. 지금은 일주일 안에 먹어야 할 음식이 없어요' };
    else { if (!DRY) await pushRef.set({ lastSent: today }, { merge: true }); continue; }
  }
  const data = { title: msg.title, body: msg.body, url: `${APP_URL}?h=${hid}#open` };
  if (DRY) { console.log('[미리보기]', u.id.slice(0, 6), '→', data.title, '/', data.body); counts.sent++; continue; }
  const res = await getMessaging().sendEachForMulticast({ tokens, data, webpush: { headers: { Urgency: 'high', TTL: '86400' } } });
  counts.sent += res.successCount; counts.failed += res.failureCount;
  const dead = res.responses.map((r, i) => (!r.success && /registration-token-not-registered|invalid-registration-token|invalid-argument/.test(r.error?.code || '')) ? tokens[i] : null).filter(Boolean);
  for (const t of dead) { await pushRef.update(new FieldPath('tokens', t), FieldValue.delete()); counts.tokensRemoved++; }
  if (!FORCE) await pushRef.set({ lastSent: today }, { merge: true });
}
console.log(`${today} ${hour}시 · 대상 ${counts.people}명 · 보냄 ${counts.sent} · 보낼 음식 없음 ${counts.nothingDue} · 실패 ${counts.failed} · 정리한 토큰 ${counts.tokensRemoved}`);
