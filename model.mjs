export const storageKey = 'mangasoko-coupon-demo-v1';
export function statusOf(coupon, now=Date.now()) {
  return coupon.usedAt ? 'used' : now > coupon.expiresAt ? 'expired' : 'available';
}
export function validateIssue(input, now=Date.now()) {
  const {discount,minimum,quantity,expiresAt}=input;
  if(!Number.isInteger(discount)||!Number.isInteger(minimum)||discount<1||minimum<discount||minimum>999999) throw new Error('割引額と最低購入額をご確認ください。');
  if(!Number.isInteger(quantity)||quantity<1||quantity>50) throw new Error('発行枚数は1〜50枚で入力してください。');
  if(!Number.isFinite(expiresAt)||expiresAt<=now) throw new Error('有効期限は未来の日付を指定してください。');
}
export function createCoupons(input, now=Date.now(), makeId=()=>crypto.randomUUID()) {
  validateIssue(input,now);
  return Array.from({length:input.quantity},()=>({id:makeId(),discount:input.discount,minimum:input.minimum,expiresAt:input.expiresAt,createdAt:now,usedAt:null}));
}
export function consume(list,id,now=Date.now()){
  const coupon=list.find(c=>c.id===id);
  if(!coupon||statusOf(coupon,now)!=='available') return {ok:false,list};
  return {ok:true,list:list.map(c=>c.id===id?{...c,usedAt:now}:c)};
}
export function shortId(id){return 'MK-'+id.replaceAll('-','').slice(0,6).toUpperCase()}
export function redeemCode(c){return c.usedAt ? c.id.replaceAll('-','').slice(-6).toUpperCase() : ''}
