import { icon } from './dom.js';
import { clock, consume, coupons, couponUrl, createCoupons, newId, statusOf, thread } from './model.js';
import { animate, cancel, cancelAll, later, T } from './motion.js';
import { createAdmin } from './admin.js';
import { createCouponPage } from './coupon.js';
import { createThread } from './dm.js';

const $ = selector => document.querySelector(selector);
const stage = $('.stage');
const panes = $('.panes');
const tabs = [...document.querySelectorAll('.tabbar button')];
const solo = new URL(location.href).searchParams.get('coupon');

let list = coupons.read();
let copied = null;
let waiting = [];        // 管理画面を開くまで見せずにおく「使用済み」の反映
let typingTimer = null;
const getCoupon = id => list.find(c => c.id === id);
const staffTab = () => panes.dataset.tab;

// ---- メッセージ
const HELLO = 'フォローしました！\nクーポンお願いします';
function messages() {
  const { startedAt, items } = thread.read();
  return [{ id: 'hello', from: 'customer', text: HELLO, at: startedAt }, ...items];
}
function sendFrom(from, text) {
  const mine = from === 'shop' ? staffDm : customerDm;
  const theirs = from === 'shop' ? customerDm : staffDm;
  const message = { id: newId(), from, text, at: Date.now() };
  const saved = thread.read();
  thread.write({ ...saved, items: [...saved.items, message] });
  cancel(typingTimer);
  mine.push(message);
  mine.receipt('送信中');
  later(T.sent, () => mine.receipt('送信済み'));
  later(T.deliver, () => {
    theirs.push(message);
    if (from === 'shop') { note('customer'); if (!web.isOpen) later(T.read, () => mine.receipt('既読')); }
    else { note('staff'); if (staffTab() === 'dm') later(T.read, () => mine.receipt('既読')); else badge('dm', true); }
  });
}
// 相手側の「…」。送ったあとは、届いた吹き出しにそのまま変わる
function draftFrom(from, filled) {
  const theirs = from === 'shop' ? customerDm : staffDm;
  cancel(typingTimer);
  typingTimer = later(filled ? T.typing : 150, () => theirs.typing(filled));
}

const staffDm = createThread({
  root: $('#staff-dm'), me: 'shop', getCoupon, getCopied: () => copied,
  onSend: text => sendFrom('shop', text), onDraft: filled => draftFrom('shop', filled),
});
const customerDm = createThread({
  root: $('#customer-dm'), me: 'customer', getCoupon,
  onSend: text => sendFrom('customer', text), onDraft: filled => draftFrom('customer', filled),
  onOpen: id => { later(T.tap, () => { $('#customer-dm').inert = true; web.open(id); }); },
});

// ---- 管理画面
const admin = createAdmin({
  root: $('#admin'),
  onIssue(input) {
    const created = createCoupons(input);
    list = [...coupons.read(), ...created];
    coupons.write(list);
    admin.added(list, created.map(c => c.id));
  },
  onCopy(id) {
    copied = couponUrl(id);
    copyText(copied);
  },
});
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.cssText = 'position:fixed;opacity:0';
    document.body.append(area);
    area.select();
    document.execCommand('copy');
    area.remove();
  }
}

// ---- クーポンページ
const web = createCouponPage({
  root: $('#web'), getCoupon,
  onUse(id) {
    const result = consume(coupons.read(), id);
    list = result.list;
    if (result.ok) {
      coupons.write(list);
      later(T.sync, () => syncUsed([id]));
    }
    return result.ok;
  },
  onClose() {
    $('#customer-dm').inert = false;
    later(T.read, () => staffDm.receipt('既読'));
  },
});
function syncUsed(ids) {
  waiting.push(...ids);
  note('staff');
  if (staffTab() === 'admin') flushUsed(); else badge('admin', true);
}
function flushUsed() {
  if (!waiting.length) return;
  const ids = waiting;
  waiting = [];
  admin.used(list, ids);
}

// ---- スタッフ側の切り替え
function badge(tab, on) {
  const button = tabs.find(b => b.dataset.tab === tab);
  if (on && !button.classList.contains('badge')) {
    animate(button.querySelector('.dot'), [{ transform: 'scale(0)' }, { transform: 'scale(1.25)', offset: 0.6 }, { transform: 'scale(1)' }], { duration: 380 });
  }
  button.classList.toggle('badge', on);
}
function showTab(tab) {
  panes.dataset.tab = tab;
  tabs.forEach(b => (b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  $('#admin').inert = tab !== 'admin';
  $('#staff-dm').inert = tab !== 'dm';
  if (tab === 'admin' && waiting.length) later(T.settle, () => { if (staffTab() === 'admin') flushUsed(); });
  if (tab === 'dm') later(T.read, () => customerDm.receipt('既読'));
  badge(tab, false);
}
tabs.forEach(button => {
  const dot = document.createElement('i');
  dot.className = 'dot';
  button.prepend(icon(button.dataset.icon), dot);
  button.addEventListener('click', () => showTab(button.dataset.tab));
});

// ---- 幅が狭いときは1台ずつ見せる
function showSide(side) {
  stage.dataset.show = side;
  document.querySelectorAll('.who').forEach(b => {
    b.setAttribute('aria-pressed', b.dataset.show === side);
    if (b.dataset.show === side) b.classList.remove('news');
  });
  (side === 'staff' ? staffDm : customerDm).toBottom();
}
function note(side) {
  if (stage.dataset.show !== side) $(`.who[data-show="${side}"]`).classList.add('news');
}
document.querySelectorAll('.who').forEach(b => b.addEventListener('click', () => showSide(b.dataset.show)));

// 2台が画面に収まる大きさに合わせる
function fit() {
  const narrow = innerWidth < 720;
  const phones = solo || narrow ? 1 : 2;
  const gap = Math.min(96, Math.max(28, innerWidth * 0.06));
  const width = 397, low = 720, high = 836;
  const roomX = (innerWidth - 32 - gap * (phones - 1)) / phones;
  const roomY = innerHeight - (narrow ? 144 : 112);
  const scale = Math.max(0.7, Math.min(1.1, roomX / width, roomY / low));
  const height = Math.max(low, Math.min(high, roomY / scale));
  const root = document.documentElement.style;
  root.setProperty('--scale', scale);
  root.setProperty('--phone-h', height + 'px');
  root.setProperty('--gap', gap + 'px');
}
addEventListener('resize', fit);

// 押した場所がわかる丸。説明中に手元を追えるようにする
document.querySelectorAll('.screen').forEach(screen => {
  screen.addEventListener('pointerdown', e => {
    const box = screen.getBoundingClientRect();
    const scale = box.width / screen.offsetWidth;
    const mark = document.createElement('i');
    mark.className = 'touch';
    mark.style.left = (e.clientX - box.left) / scale + 'px';
    mark.style.top = (e.clientY - box.top) / scale + 'px';
    screen.append(mark);
    setTimeout(() => mark.remove(), 520);
  });
});

function tick() { document.querySelectorAll('.statusbar time').forEach(el => { el.textContent = clock(Date.now()); }); }

// ---- やり直し（2回押し）
const reset = $('#reset');
let armed = null;
function disarm() { clearTimeout(armed); armed = null; reset.textContent = '最初からやり直す'; }
reset.addEventListener('click', () => {
  if (!armed) {
    reset.textContent = 'もう一度押すと、すべて消えます';
    armed = setTimeout(disarm, 2600);
    return;
  }
  disarm();
  cancelAll();
  coupons.write([]);
  thread.write({ startedAt: Date.now(), items: [] });
  copied = null;
  web.reset();
  cancelAll();
  start();
  document.querySelectorAll('.phone').forEach(p => animate(p.firstElementChild, [{ opacity: 0 }, { opacity: 1 }], { duration: 420 }));
});

function start() {
  list = coupons.read();
  waiting = [];
  admin.reset();
  admin.render(list);
  staffDm.render(messages());
  customerDm.render(messages());
  badge('dm', false);
  badge('admin', false);
  showTab('admin');
  showSide('staff');
}

// 同じブラウザの別タブで使われた・発行された分を取り込む
addEventListener('storage', () => {
  const before = new Map(list.map(c => [c.id, c.usedAt]));
  list = coupons.read();
  const used = list.filter(c => c.usedAt && before.get(c.id) === null).map(c => c.id);
  web.refresh();
  if (solo) return;
  if (used.length) syncUsed(used); else if (!waiting.length) admin.render(list);
  if (!web.isOpen) { staffDm.render(messages()); customerDm.render(messages()); }
});
setInterval(() => {
  tick();
  if (!waiting.length && list.some(c => statusOf(c) === 'expired')) admin.render(list);
}, 30000);

if (!solo && !thread.read().items.length) thread.write({ startedAt: Date.now(), items: [] });

fit();
tick();
start();
if (solo) {
  document.body.classList.add('solo');
  showSide('customer');
  web.open(solo, { instant: true });
}
