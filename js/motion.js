// 動きの間合い（ミリ秒）。説明の速さに合わせてここだけ変えればよい。
export const T = {
  issue: 750,        // 「発行」を押してから一覧に出るまで
  typing: 450,       // 店が入力を始めてから、お客様側に「…」が出るまで
  sent: 450,         // 送信 →「送信済み」
  deliver: 1300,     // 送信 → お客様側に届くまで
  arrive: 760,       // 届いた吹き出しが伸びきるまで
  read: 1400,        // 届く →「既読」
  tap: 170,          // リンクを押した手応え
  load: 1150,        // クーポンページの読み込み
  redeem: 1200,      // 「使用済みにする」の処理
  stamp: 420,        // 券が色あせてからスタンプまで
  sync: 1000,        // 使用済み → 管理画面へ反映
  settle: 520,       // タブを切り替えてから反映を見せるまで
};

export const GLIDE = 'cubic-bezier(.32,.72,0,1)';
export const SOFT = 'cubic-bezier(.22,1,.36,1)';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export function animate(el, frames, options) {
  if (reduced.matches) return null;
  return el.animate(frames, { easing: SOFT, fill: 'backwards', ...options });
}

// リセットしたら、待っている処理をまとめて取り消す
const timers = new Set();
export function later(ms, fn) {
  const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
  timers.add(id);
  return id;
}
export function cancel(id) { clearTimeout(id); timers.delete(id); }
export function cancelAll() { timers.forEach(clearTimeout); timers.clear(); }

// 高さを開きながら見せる
export function unfold(el, { from = 0, duration = 480, delay = 0, easing = SOFT } = {}) {
  const to = el.offsetHeight;
  el.style.overflow = 'clip';
  animate(el, [{ height: from + 'px' }, { height: to + 'px' }], { duration, delay, easing });
  setTimeout(() => { el.style.overflow = ''; }, duration + delay);
}
