// DM画面。スタッフ側とお客様側で同じ部品を使い、向きだけを変える。
import { h, icon, avatar } from './dom.js';
import { clock, isoDate, monthDay, splitLinks, yen } from './model.js';
import { animate, unfold, GLIDE, T } from './motion.js';

const PEOPLE = {
  shop: { name: '店舗アカウント', user: 'sample_shop', relation: 'フォロー中' },
  customer: { name: 'お客様', user: 'sample_user', relation: 'あなたをフォローしています' },
};
const GAP = 10 * 60 * 1000;
const dayTime = t => `${isoDate(t) === isoDate(Date.now()) ? '今日' : monthDay(t)} ${clock(t)}`;

export function createThread({ root, me, getCoupon, onSend, onDraft, onOpen, getCopied }) {
  const peerId = me === 'shop' ? 'customer' : 'shop';
  const peer = PEOPLE[peerId];
  let last = null;
  let typing = null;

  const receipt = h('div', { class: 'receipt', 'aria-live': 'polite' });
  const log = h('div', { class: 'dm-log', role: 'log', 'aria-label': `${peer.name}とのメッセージ`, tabindex: '0' });

  const input = h('textarea', { rows: '1', placeholder: 'メッセージ...', 'aria-label': 'メッセージを入力', id: `message-${me}` });
  const send = h('button', { class: 'send', type: 'submit' }, '送信');
  const paste = h('button', { class: 'paste', type: 'button', tabindex: '-1' }, 'ペースト');
  const form = h('form', { class: 'compose' },
    paste,
    h('span', { class: 'cam', 'aria-hidden': 'true' }, icon('camera')),
    input,
    h('span', { class: 'extras', 'aria-hidden': 'true' }, icon('mic'), icon('image'), icon('smile')),
    send);

  root.classList.add('dm');
  root.append(
    h('header', { class: 'dm-head' },
      h('span', { class: 'back', 'aria-hidden': 'true' }, icon('back')),
      avatar(peerId),
      h('div', { class: 'dm-name' }, h('strong', {}, peer.name), h('span', {}, peer.user)),
      h('span', { class: 'dm-tools', 'aria-hidden': 'true' }, icon('phone'), icon('video'))),
    log, form);

  // ---- 入力欄
  function pasteable() {
    const text = getCopied?.();
    return text && !input.value.includes(text) ? text : null;
  }
  function togglePaste(show) {
    const next = Boolean(show && pasteable());
    if (next && !paste.classList.contains('on')) {
      animate(paste, [{ opacity: 0, transform: 'translateY(6px) scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: 220 });
    }
    paste.classList.toggle('on', next);
    paste.tabIndex = next ? 0 : -1;
  }
  function draftChanged() {
    const filled = input.value.trim() !== '';
    form.classList.toggle('filled', filled);
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 104) + 'px';
    log.scrollTop = log.scrollHeight;
    onDraft?.(filled);
  }
  input.addEventListener('input', () => { togglePaste(false); draftChanged(); });
  input.addEventListener('focus', () => togglePaste(true));
  input.addEventListener('click', () => togglePaste(true));
  input.addEventListener('blur', () => togglePaste(false));
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); }
  });
  paste.addEventListener('pointerdown', e => e.preventDefault());
  paste.addEventListener('click', () => {
    const text = pasteable();
    if (!text) return;
    const before = input.value.slice(0, input.selectionStart);
    const after = input.value.slice(input.selectionEnd);
    input.value = before + (before && !/\s$/.test(before) ? '\n' : '') + text + after;
    togglePaste(false);
    draftChanged();
    input.focus();
    togglePaste(false);
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    togglePaste(false);
    form.classList.remove('filled');
    input.style.height = 'auto';
    onSend(text);
  });

  // ---- 吹き出し
  function preview(coupon) {
    return h('span', { class: 'preview' },
      h('span', { class: 'preview-art' }, h('b', {}, yen(coupon.discount)), '円引き'),
      h('span', { class: 'preview-text' }, h('strong', {}, 'お買い物クーポン'), h('span', {}, location.host || 'localhost')));
  }
  function bubble(message) {
    const el = h('div', { class: 'bubble' });
    const parts = splitLinks(message.text);
    const text = h('div', { class: 'bubble-text' }, parts.map(part => {
      if (!part.url) return part.text;
      if (!part.couponId || !onOpen) return h('span', { class: 'link' }, part.text);
      return h('button', { class: 'link', type: 'button', onclick: () => open(part.couponId, el) }, part.text);
    }));
    el.append(text);
    const linked = parts.find(part => part.couponId && getCoupon(part.couponId));
    if (linked) {
      const card = preview(getCoupon(linked.couponId));
      el.classList.add('has-preview');
      el.append(onOpen
        ? h('button', { class: 'preview-tap', type: 'button', 'aria-label': 'クーポンを開く', onclick: () => open(linked.couponId, el) }, card)
        : card);
    }
    return el;
  }
  function open(id, el) {
    el.classList.add('pressed');
    setTimeout(() => el.classList.remove('pressed'), 420);
    onOpen(id);
  }
  function row(message) {
    const mine = message.from === me;
    const stamp = (!last || message.at - last.at > GAP) && h('div', { class: 'when' }, dayTime(message.at));
    const grouped = last && !stamp && last.from === message.from;
    if (grouped && !mine) [...log.querySelectorAll('.theirs:not(.typing) .avatar')].at(-1)?.classList.add('ghost');
    last = message;
    return h('div', { class: `msg ${mine ? 'mine' : 'theirs'}${grouped ? ' grouped' : ''}` }, stamp,
      h('div', { class: 'line' }, !mine && avatar(peerId), bubble(message)));
  }

  // 新しい吹き出しが伸びるあいだ、いちばん下を見せ続ける
  function pin(ms) {
    const end = performance.now() + ms;
    const step = () => {
      log.scrollTop = log.scrollHeight;
      if (performance.now() < end) requestAnimationFrame(step);
    };
    step();
    setTimeout(() => { log.scrollTop = log.scrollHeight; }, ms + 40);
  }
  function enter(el, from, mine) {
    if (el === typing) log.append(el); else log.insertBefore(el, receipt);
    const duration = mine ? 520 : T.arrive;
    unfold(el, { from, duration, easing: GLIDE });
    animate(el.querySelector('.bubble'),
      [{ opacity: from ? 0.6 : 0, transform: `translateY(${from ? 0 : 18}px) scale(.9)` }, { opacity: 1, transform: 'none' }],
      { duration, easing: GLIDE });
    el.querySelector('.bubble').style.transformOrigin = mine ? '100% 100%' : '0 100%';
    pin(duration + 40);
  }

  return {
    render(messages) {
      last = null;
      typing = null;
      log.replaceChildren(h('div', { class: 'profile' },
        avatar(peerId), h('strong', {}, peer.name), h('span', {}, peer.user), h('span', {}, peer.relation)));
      for (const message of messages) log.append(row(message));
      receipt.textContent = last?.from === me && messages.length > 1 ? '既読' : '';
      log.append(receipt);
      input.value = '';
      input.style.height = 'auto';
      form.classList.remove('filled');
      togglePaste(false);
      log.scrollTop = log.scrollHeight;
    },
    toBottom() { log.scrollTop = log.scrollHeight; },
    push(message) {
      const mine = message.from === me;
      const from = !mine && typing ? typing.offsetHeight + receipt.offsetHeight : 0;
      if (!mine && typing) { typing.remove(); typing = null; }
      if (!mine) receipt.textContent = '';
      enter(row(message), from, mine);
    },
    receipt(text) {
      if (last?.from !== me || receipt.textContent === text) return;
      const fresh = receipt.textContent === '';
      receipt.textContent = text;
      if (fresh) { unfold(receipt, { duration: 260 }); pin(300); }
      animate(receipt, [{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
    },
    typing(on) {
      if (on && !typing) {
        typing = h('div', { class: 'msg theirs typing' },
          h('div', { class: 'line' }, avatar(peerId), h('div', { class: 'bubble', 'aria-label': '入力中' }, h('i'), h('i'), h('i'))));
        enter(typing, 0, false);
      } else if (!on && typing) {
        const gone = typing;
        typing = null;
        gone.style.overflow = 'clip';
        animate(gone, [{ height: gone.offsetHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 240 });
        setTimeout(() => gone.remove(), 230);
      }
    },
  };
}
