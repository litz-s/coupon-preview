// クーポンのデータと判定。画面には触らない。
export const couponKey = 'coupon-preview-coupons-v2';
export const threadKey = 'coupon-preview-thread-v2';

const CHARS = 'abcdefghjkmnpqrstuvwxyz23456789';
export function newId(length = 12) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, b => CHARS[b % CHARS.length]).join('');
}

export function statusOf(coupon, now = Date.now()) {
  return coupon.usedAt ? 'used' : now > coupon.expiresAt ? 'expired' : 'available';
}

export function validateIssue(input, now = Date.now()) {
  const { discount, minimum, quantity, expiresAt } = input;
  if (!Number.isInteger(discount) || !Number.isInteger(minimum) || discount < 1 || minimum < discount || minimum > 999999) {
    throw new Error('最低購入額は、割引額以上にしてください。');
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) throw new Error('枚数は1〜50枚で入力してください。');
  if (!Number.isFinite(expiresAt) || expiresAt <= now) throw new Error('有効期限は今日以降の日付にしてください。');
}

export function createCoupons(input, now = Date.now(), makeId = newId) {
  validateIssue(input, now);
  return Array.from({ length: input.quantity }, () => ({
    id: makeId(), discount: input.discount, minimum: input.minimum,
    expiresAt: input.expiresAt, createdAt: now, usedAt: null,
  }));
}

export function consume(list, id, now = Date.now()) {
  const coupon = list.find(c => c.id === id);
  if (!coupon || statusOf(coupon, now) !== 'available') return { ok: false, list };
  return { ok: true, list: list.map(c => (c.id === id ? { ...c, usedAt: now } : c)) };
}

export const shortId = id => 'CP-' + id.slice(0, 6).toUpperCase();
export const redeemCode = c => (c.usedAt ? c.id.slice(-6).toUpperCase() : '');

// URL とメッセージ本文
export function couponUrl(id, base = location.href) {
  const url = new URL(base);
  url.search = '';
  url.hash = '';
  url.searchParams.set('coupon', id);
  return url.href;
}
export function splitLinks(text) {
  return text.split(/(https?:\/\/[^\s]+)/g).filter(Boolean).map(part => {
    if (!/^https?:\/\//.test(part)) return { text: part };
    let couponId = null;
    try { couponId = new URL(part).searchParams.get('coupon'); } catch { /* 途中までのURL */ }
    return { text: part, url: true, couponId };
  });
}

// 表示用の整形
const TZ = 'Asia/Tokyo';
export const yen = n => new Intl.NumberFormat('ja-JP').format(n);
export const monthDay = t => new Intl.DateTimeFormat('ja-JP', { month: 'numeric', day: 'numeric', timeZone: TZ }).format(t);
export const longDate = t => new Intl.DateTimeFormat('ja-JP', { year: 'numeric', month: 'long', day: 'numeric', timeZone: TZ }).format(t);
export const clock = t => new Intl.DateTimeFormat('ja-JP', { hour: 'numeric', minute: '2-digit', hourCycle: 'h23', timeZone: TZ }).format(t);
export const isoDate = t => new Intl.DateTimeFormat('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: TZ }).format(t);

// 保存。LocalStorage が使えないときは、この画面の中だけで保持する。
function slot(key, fallback) {
  let memory = fallback();
  return {
    read() {
      try {
        const raw = localStorage.getItem(key);
        memory = raw ? JSON.parse(raw) : fallback();
      } catch { /* memory をそのまま使う */ }
      return memory;
    },
    write(value) {
      memory = value;
      try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* 同上 */ }
    },
  };
}
export const coupons = slot(couponKey, () => []);
export const thread = slot(threadKey, () => ({ startedAt: Date.now(), items: [] }));
