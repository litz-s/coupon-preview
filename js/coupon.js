// DMのリンクから開くクーポンページ（アプリ内ブラウザ）。
import { h, icon } from './dom.js';
import { clock, longDate, monthDay, redeemCode, shortId, statusOf, yen } from './model.js';
import { animate, cancel, later, GLIDE, SOFT, T } from './motion.js';

export function createCouponPage({ root, getCoupon, onUse, onClose }) {
  let id = null;
  let loading = null;

  const bar = h('i', { class: 'web-bar' });
  const close = h('button', { class: 'web-close', type: 'button', 'aria-label': 'クーポンを閉じる' }, icon('close'));
  const page = h('div', { class: 'web-page' });
  const confirm = h('button', { class: 'solid danger', type: 'button' }, h('span', {}, '使用済みにする'));
  const cancelUse = h('button', { class: 'plain', type: 'button' }, 'キャンセル');
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sheet-title' },
    h('h2', { id: 'sheet-title' }, 'このクーポンを使いますか？'),
    h('p', {}, 'レジでスタッフに見せてから押してください。', h('br'), '使用済みにすると、元に戻せません。'),
    confirm, cancelUse);
  const shade = h('div', { class: 'shade' });
  const layer = h('div', { class: 'layer', inert: true }, shade, sheet);
  root.append(
    h('header', { class: 'web-head' }, close,
      h('div', { class: 'web-title' }, h('strong', {}, 'お買い物クーポン'), h('span', {}, location.host || 'localhost')),
      h('span', { class: 'web-more', 'aria-hidden': 'true' }, icon('more')), bar),
    page, layer);
  root.inert = true;

  function ask(show) {
    layer.classList.toggle('on', show);
    layer.inert = !show;
    page.inert = show;
    confirm.classList.remove('loading');
    cancelUse.disabled = false;
    if (show) confirm.focus({ preventScroll: true });
  }
  cancelUse.addEventListener('click', () => ask(false));
  shade.addEventListener('click', () => { if (!confirm.classList.contains('loading')) ask(false); });
  confirm.addEventListener('click', () => {
    if (confirm.classList.contains('loading')) return;
    confirm.classList.add('loading');
    cancelUse.disabled = true;
    const target = id;
    later(T.redeem, () => {
      const done = onUse(target);
      ask(false);
      if (id !== target) return;
      if (done) stampDown(); else draw();
    });
  });
  close.addEventListener('click', () => api.close());

  function face(coupon, state) {
    const amount = yen(coupon.discount);
    return h('article', { class: `ticket ${state}` },
      h('div', { class: 'ticket-face' },
        h('p', { class: `amount n${amount.length}` }, h('b', {}, amount), h('span', {}, '円引き')),
        h('p', { class: 'condition' }, `${yen(coupon.minimum)}円以上のお買い物で`)),
      h('div', { class: 'ticket-stub' },
        h('div', {}, h('span', {}, '有効期限'), h('strong', {}, longDate(coupon.expiresAt))),
        h('div', {}, h('span', {}, 'クーポン番号'), h('strong', {}, shortId(coupon.id)))),
      state === 'used' && h('div', { class: 'stamp', role: 'img', 'aria-label': '使用済み' }, h('b', {}, '使用済'), h('span', {}, monthDay(coupon.usedAt))));
  }
  function foot(coupon, state) {
    if (state === 'used') {
      return h('div', { class: 'code' }, h('span', {}, 'レジ確認用コード'), h('b', {}, redeemCode(coupon)),
        h('span', {}, `${monthDay(coupon.usedAt)} ${clock(coupon.usedAt)} に使用しました`));
    }
    if (state === 'expired') return h('p', { class: 'over' }, 'このクーポンは有効期限が切れています');
    return h('div', { class: 'use' },
      h('button', { class: 'solid', type: 'button', onclick: () => ask(true) }, h('span', {}, 'クーポンを使用する')),
      h('p', {}, '1回限り有効です。レジで会計の前に押してください。'));
  }
  function draw(as) {
    const coupon = getCoupon(id);
    if (!coupon) {
      page.replaceChildren(h('div', { class: 'missing' }, h('strong', {}, 'クーポンが見つかりません'),
        h('p', {}, 'このデモでは、発行したブラウザでだけクーポンを開けます。')));
      return;
    }
    const state = as || statusOf(coupon);
    page.replaceChildren(face(coupon, state), foot(coupon, state));
  }
  // 券が色あせる → スタンプが押される → コードが出る
  function stampDown() {
    draw();
    const at = T.stamp;
    const ticket = page.querySelector('.ticket');
    const from = { backgroundColor: '#d92d20', color: '#fff' };
    animate(page.querySelector('.ticket-face'), [from, {}], { duration: 520, easing: 'ease-out' });
    animate(page.querySelector('.stamp'), [
      { opacity: 0, transform: 'rotate(-4deg) scale(2.1)' },
      { opacity: 1, transform: 'rotate(-12deg) scale(.94)', offset: 0.7, easing: 'ease-out' },
      { opacity: 1, transform: 'rotate(-12deg) scale(1)' }], { duration: 340, delay: at, easing: 'cubic-bezier(.6,0,.9,.4)' });
    animate(ticket, [{ transform: 'none' }, { transform: 'translateY(4px) scale(.992)' }, { transform: 'none' }], { duration: 260, delay: at + 230, easing: 'ease-out' });
    animate(page.querySelector('.code'), [{ opacity: 0, transform: 'translateY(22px)' }, { opacity: 1, transform: 'none' }], { duration: 620, delay: at + 620, easing: SOFT });
  }

  const api = {
    get isOpen() { return id !== null; },
    open(next, { instant = false } = {}) {
      if (loading) cancel(loading);
      id = next;
      root.inert = false;
      root.classList.add('on');
      page.scrollTop = 0;
      if (instant) { draw(); return; }
      page.replaceChildren();
      bar.classList.remove('done');
      bar.classList.add('run');
      loading = later(T.load, () => {
        loading = null;
        bar.classList.add('done');
        draw();
        [...page.children].forEach((el, i) => animate(el,
          [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 560, delay: i * 110, easing: GLIDE }));
      });
    },
    close() {
      if (loading) { cancel(loading); loading = null; }
      if (confirm.classList.contains('loading')) return;
      ask(false);
      id = null;
      root.inert = true;
      root.classList.remove('on');
      bar.classList.remove('run', 'done');
      onClose?.();
    },
    reset() {
      confirm.classList.remove('loading');
      api.close();
    },
    // 別のタブで使われたときなど
    refresh() { if (id && !loading && !confirm.classList.contains('loading')) { ask(false); draw(); } },
  };
  return api;
}
