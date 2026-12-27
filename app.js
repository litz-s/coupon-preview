import {storageKey,statusOf,createCoupons,consume,shortId,redeemCode} from './model.mjs';
const $=id=>document.getElementById(id);
const fmt=n=>new Intl.NumberFormat('ja-JP').format(n);
const dateFmt=t=>new Intl.DateTimeFormat('ja-JP',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Tokyo'}).format(t);
const dateTime=t=>new Intl.DateTimeFormat('ja-JP',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',timeZone:'Asia/Tokyo'}).format(t);
const statusText={available:'未使用',used:'使用済み',expired:'期限切れ'};
const onlyId=new URL(location.href).searchParams.get('coupon');
let list=[],selected=onlyId,confirming=false,storageOk=true,toastTimer,filter='all';
function read(){try{const value=JSON.parse(localStorage.getItem(storageKey)||'[]');if(Array.isArray(value)) return value}catch{storageOk=false}return list}
function write(next){list=next;try{localStorage.setItem(storageKey,JSON.stringify(list))}catch{storageOk=false;toast('端末内保存が使えないため、この画面のみで保持します。')}}
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2800)}
function selectCoupon(id,focus=false){selected=id;confirming=false;render();if(focus&&matchMedia('(max-width:660px)').matches)showMobile('customer')}
function showMobile(side){document.querySelectorAll('.mobile-tabs button').forEach(b=>b.classList.toggle('active',b.dataset.mobile===side));document.querySelectorAll('.device').forEach(d=>d.classList.toggle('active-device',d.classList.contains(side)))}
function couponUrl(id){const url=new URL(location.href);url.search='';url.hash='';url.searchParams.set('coupon',id);return url.href}
async function copy(id){try{await navigator.clipboard.writeText(couponUrl(id));toast('クーポンリンクをコピーしました。')}catch{window.prompt('クーポンリンクをコピーしてください（このブラウザ内のみ利用可能）',couponUrl(id))}}
function dateInput(days){const d=new Date(Date.now()+days*86400000);return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(d)}
function render(){
  const now=Date.now();$('total').textContent=list.length;$('available').textContent=list.filter(c=>statusOf(c,now)==='available').length;$('used').textContent=list.filter(c=>statusOf(c,now)==='used').length;
  const visible=[...list].reverse().filter(c=>filter==='all'||statusOf(c,now)===filter);
  $('history').replaceChildren();
  if(!visible.length){const e=document.createElement('p');e.className='empty-history';e.textContent=list.length?'該当するクーポンはありません。':'クーポンを発行すると、ここに表示されます。';$('history').append(e)}
  for(const c of visible){
    const state=statusOf(c,now),el=document.createElement('article');el.className='history-item'+(c.id===selected?' selected':'');
    el.innerHTML='<div class="item-top"><div class="item-info"><strong></strong><small></small></div><span class="status"></span></div><div class="item-meta"><span class="expiry"></span><span class="used-date"></span></div><div class="item-actions"><button type="button" class="secondary choose">表示する</button><button type="button" class="secondary copy">リンクをコピー</button></div>';
    el.querySelector('strong').textContent=fmt(c.discount)+'円 OFF';
    el.querySelector('small').textContent=shortId(c.id)+' ・ '+fmt(c.minimum)+'円以上';
    const badge=el.querySelector('.status');badge.classList.add(state);badge.textContent=statusText[state];
    el.querySelector('.expiry').textContent='期限 '+dateFmt(c.expiresAt);
    el.querySelector('.used-date').textContent=c.usedAt?'使用 '+dateTime(c.usedAt):'';
    if(c.usedAt){ const check=document.createElement('div');check.className='staff-code';check.textContent='確認コード '+redeemCode(c);el.querySelector('.item-meta').after(check); }
    const choose=el.querySelector('.choose');if(c.id===selected){choose.classList.add('active');choose.textContent='表示中'}
    choose.onclick=()=>selectCoupon(c.id,true);
    el.querySelector('.copy').onclick=()=>copy(c.id);
    $('history').appendChild(el);
  }
  renderCustomer();
}
function renderCustomer(){
  const c=list.find(x=>x.id===selected),view=$('customer-view');
  if(!c){
    view.innerHTML='<div class="customer-empty"><div class="empty-symbol">券</div><h3></h3><p></p></div>';
    view.querySelector('h3').textContent=onlyId?'クーポンが見つかりません':'クーポンを選択してください';
    view.querySelector('p').textContent=onlyId?'このデモブラウザで発行したクーポンのみ表示できます。':'スタッフ画面で発行すると、ここに表示されます。';
    return;
  }
  const state=statusOf(c);
  if(state!=='available') confirming=false;
  view.innerHTML='<article class="coupon"><div class="coupon-hero"><div class="kicker">お買い物クーポン</div><div class="amount"><b></b><span>円 OFF</span></div><div class="condition"></div></div><div class="coupon-body"><div class="coupon-status"><span class="status"></span></div><dl><div><dt>有効期限</dt><dd class="expiry"></dd></div><div><dt>クーポンID</dt><dd class="coupon-id"></dd></div></dl></div></article><div id="customer-actions"></div><div class="coupon-notes"><strong>ご利用条件</strong><ul><li>指定金額以上のお買い物で利用できます。</li><li>このクーポンは1回限り有効です。</li><li>レジスタッフの前で使用してください。</li></ul></div>';
  view.querySelector('.amount b').textContent=fmt(c.discount);
  view.querySelector('.condition').textContent=fmt(c.minimum)+'円以上のお買い物で利用可能';
  const badge=view.querySelector('.status');badge.classList.add(state);badge.textContent=statusText[state];
  view.querySelector('.expiry').textContent=dateFmt(c.expiresAt)+' 23:59';
  view.querySelector('.coupon-id').textContent=shortId(c.id);
  const actions=view.querySelector('#customer-actions');
  if(state==='used'){
    actions.innerHTML='<div class="used-panel"><div class="check">✓</div><strong>クーポンを使用しました</strong><small></small><div class="code"><span>レジ確認コード</span><b></b></div></div>';
    actions.querySelector('small').textContent='使用日時：'+dateTime(c.usedAt);
    actions.querySelector('.code b').textContent=redeemCode(c);return;
  }
  if(state==='expired'){actions.innerHTML='<div class="expired-panel">このクーポンの有効期限が切れています。</div>';return;}
  if(confirming){
    actions.innerHTML='<div class="notice"><strong>スタッフに画面を提示してください。</strong>使用済みにすると、取り消すことはできません。</div><button id="confirm-use" class="primary" style="margin-top:12px">使用済みにする</button><button id="cancel-use" class="secondary" style="width:100%;margin-top:8px">キャンセル</button>';
    actions.querySelector('#cancel-use').onclick=()=>{confirming=false;renderCustomer()};
    actions.querySelector('#confirm-use').onclick=()=>{
      const result=consume(read(),c.id);
      if(!result.ok){list=result.list;confirming=false;render();toast('使用済み、または期限切れです。');return;}
      write(result.list);confirming=false;render();toast('使用済みに更新しました。');
    };
  }else{
    actions.innerHTML='<button class="primary" id="start-use">クーポンを使用する</button>';
    actions.querySelector('button').onclick=()=>{confirming=true;renderCustomer()};
  }
}
list=read();if(!onlyId) selected=list.at(-1)?.id||null;else document.body.classList.add('customer-only');
$('expiry').value=dateInput(30);$('expiry').min=dateInput(0);
$('issue-form').onsubmit=e=>{
  e.preventDefault();$('form-error').textContent='';
  try{
    const created=createCoupons({discount:Number($('discount').value),minimum:Number($('minimum').value),quantity:Number($('quantity').value),expiresAt:Date.parse($('expiry').value+'T23:59:59.999+09:00')});
    write([...read(),...created]);filter='all';$('filter').value='all';selectCoupon(created[0].id);toast(created.length+'件のクーポンを発行しました。');
  }catch(err){$('form-error').textContent=err.message;}
};
$('filter').onchange=e=>{filter=e.target.value;render()};
$('reset').onclick=()=>{if(window.confirm('デモの発行・使用履歴をすべてリセットしますか？')){write([]);selected=null;confirming=false;filter='all';$('filter').value='all';render();toast('デモをリセットしました。')}};
document.querySelectorAll('.mobile-tabs button').forEach(b=>b.onclick=()=>showMobile(b.dataset.mobile));
window.addEventListener('storage',e=>{if(e.key===storageKey||e.key===null){list=read();render()}});
setInterval(()=>{if(list.some(c=>statusOf(c)==='expired'))render()},60000);
render();
