// スタッフの管理画面。発行・コピー・履歴。
import { h } from './dom.js';
import { clock, isoDate, monthDay, redeemCode, shortId, statusOf, yen } from './model.js';
import { animate, later, unfold, SOFT, T } from './motion.js';

const LABEL = { available: '未使用', used: '使用済み', expired: '期限切れ' };
const FILTERS = [['all', 'すべて'], ['available', '未使用'], ['used', '使用済み'], ['expired', '期限切れ']];
const DAY = 86400000;

export function createAdmin({ root, onIssue, onCopy }) {
  let list = [];
  let filter = 'all';
  let busy = false;

  const number = (id, value, max) => h('input', { id, type: 'number', inputmode: 'numeric', min: '1', max, value, required: true });
  const discount = number('discount', '300', '999999');
  const minimum = number('minimum', '1000', '999999');
  const quantity = number('quantity', '1', '50');
  const expiry = h('input', { id: 'expiry', type: 'date', required: true });
  const step = by => () => { quantity.value = Math.min(50, Math.max(1, (Number(quantity.value) || 1) + by)); };
  const error = h('p', { class: 'error', role: 'alert' });
  const submit = h('button', { class: 'solid', type: 'submit' }, h('span', {}, 'クーポンを発行'));

  const field = (label, id, control) => h('div', { class: 'field' }, h('label', { for: id }, label), control);
  const form = h('form', { class: 'issue', novalidate: true },
    field('割引額', 'discount', h('span', { class: 'unit' }, discount, '円')),
    field('最低購入額', 'minimum', h('span', { class: 'unit' }, minimum, '円')),
    field('有効期限', 'expiry', expiry),
    field('枚数', 'quantity', h('span', { class: 'stepper' },
      h('button', { type: 'button', 'aria-label': '1枚減らす', onclick: step(-1) }, '−'),
      quantity,
      h('button', { type: 'button', 'aria-label': '1枚増やす', onclick: step(1) }, '+'))),
    error, submit);

  const counts = {};
  const tabs = h('div', { class: 'filters', role: 'group', 'aria-label': '発行履歴の絞り込み' },
    FILTERS.map(([key, label]) => h('button', { type: 'button', 'data-filter': key, onclick: () => { filter = key; draw(); } },
      counts[key] = h('b', {}, '0'), h('span', {}, label))));
  const history = h('div', { class: 'history' });
  const page = h('div', { class: 'admin-page' }, h('h1', {}, 'クーポン管理'), form, tabs, history);
  root.append(page);

  form.addEventListener('submit', e => {
    e.preventDefault();
    if (busy) return;
    error.textContent = '';
    busy = true;
    submit.classList.add('loading');
    later(T.issue, () => {
      busy = false;
      submit.classList.remove('loading');
      try {
        onIssue({
          discount: Number(discount.value), minimum: Number(minimum.value), quantity: Number(quantity.value),
          expiresAt: Date.parse(expiry.value + 'T23:59:59.999+09:00'),
        });
      } catch (err) { error.textContent = err.message; }
    });
  });

  function copyButton(coupon) {
    const button = h('button', { class: 'copy', type: 'button' }, h('span', {}, 'リンクをコピー'));
    let back;
    button.addEventListener('click', () => {
      onCopy(coupon.id);
      history.querySelectorAll('.copy.done').forEach(b => { b.classList.remove('done'); b.textContent = 'リンクをコピー'; });
      button.classList.add('done');
      button.textContent = 'コピーしました';
      clearTimeout(back);
      back = setTimeout(() => { button.classList.remove('done'); button.textContent = 'リンクをコピー'; }, 2600);
    });
    return button;
  }
  function row(coupon) {
    const state = statusOf(coupon);
    return h('article', { class: `item ${state}`, 'data-id': coupon.id },
      h('div', { class: 'item-top' }, h('strong', {}, `${yen(coupon.discount)}円引き`), h('span', { class: 'state' }, h('span', {}, LABEL[state]))),
      h('div', { class: 'item-sub' },
        h('span', {}, h('span', {}, shortId(coupon.id)), h('span', {}, `${yen(coupon.minimum)}円以上`), h('span', {}, `${monthDay(coupon.expiresAt)}まで`)),
        state === 'available' && copyButton(coupon)),
      coupon.usedAt && h('div', { class: 'item-used' },
        h('span', {}, `${monthDay(coupon.usedAt)} ${clock(coupon.usedAt)} に使用`),
        h('span', {}, 'レジ確認用コード ', h('b', {}, redeemCode(coupon)))));
  }
  function setCount(key, value) {
    const el = counts[key];
    if (el.textContent === String(value)) return;
    el.textContent = value;
    animate(el, [{ transform: 'translateY(9px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420 });
  }
  function draw() {
    setCount('all', list.length);
    for (const key of ['available', 'used', 'expired']) setCount(key, list.filter(c => statusOf(c) === key).length);
    tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.filter === filter));
    const shown = [...list].reverse().filter(c => filter === 'all' || statusOf(c) === filter);
    history.replaceChildren(...(shown.length ? shown.map(row) : [h('p', { class: 'none' }, list.length ? '該当するクーポンはありません' : 'まだ発行していません')]));
  }
  const find = id => history.querySelector(`[data-id="${CSS.escape(id)}"]`);
  function reveal(el) {
    const top = el.offsetTop, bottom = top + el.offsetHeight;
    if (bottom > root.scrollTop + root.clientHeight - 12) root.scrollTo({ top: bottom - root.clientHeight + 28, behavior: 'smooth' });
    else if (top < root.scrollTop) root.scrollTo({ top: top - 80, behavior: 'smooth' });
  }

  return {
    render(next) { list = next; draw(); },
    reset() {
      filter = 'all'; busy = false; error.textContent = '';
      submit.classList.remove('loading');
      discount.value = 300; minimum.value = 1000; quantity.value = 1;
      expiry.min = isoDate(Date.now());
      expiry.value = isoDate(Date.now() + 30 * DAY);
      root.scrollTop = 0;
    },
    // 発行直後：新しい行が上から開く
    added(next, ids) {
      list = next; filter = 'all'; draw();
      ids.slice(0, 8).reverse().forEach((id, i) => {
        const el = find(id);
        unfold(el, { duration: 520, delay: i * 60 });
        animate(el, [{ opacity: 0, backgroundColor: '#fdeceb' }, { opacity: 1, backgroundColor: '#fdeceb', offset: 0.4 }, { opacity: 1, backgroundColor: '#fff' }], { duration: 1500, delay: i * 60 });
      });
      reveal(find(ids.at(-1)));
    },
    // お客様が使ったあと：状態がめくれて、使用日時とコードが開く
    used(next, ids) {
      list = next; filter = 'all'; draw();
      for (const id of ids) {
        const el = find(id);
        if (!el) continue;
        reveal(el);
        const state = el.querySelector('.state');
        const now = state.firstChild;
        const before = h('span', { class: 'was', 'aria-hidden': 'true' }, LABEL.available);
        state.append(before);
        animate(before, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-100%)', opacity: 0 }], { duration: 480, delay: 320, fill: 'both' });
        animate(now, [{ transform: 'translateY(100%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 480, delay: 320 });
        setTimeout(() => before.remove(), 800);
        unfold(el.querySelector('.item-used'), { duration: 520, delay: 560 });
        animate(el.querySelector('.item-used'), [{ opacity: 0 }, { opacity: 1 }], { duration: 520, delay: 640, easing: SOFT });
        animate(el, [{ backgroundColor: '#fff' }, { backgroundColor: '#fdeceb', offset: 0.12 }, { backgroundColor: '#fdeceb', offset: 0.65 }, { backgroundColor: '#fff' }], { duration: 3000, easing: 'linear' });
      }
    },
  };
}
