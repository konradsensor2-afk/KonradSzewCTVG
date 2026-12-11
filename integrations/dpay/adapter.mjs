import { createHash, timingSafeEqual } from 'node:crypto';

// Server-only, deliberately not wired to live checkout.
// Reference: https://docs.dpay.pl/docs/cykl-platnosci/rejestracja-transakcji/
// https://docs.dpay.pl/docs/cykl-platnosci/obsluga-ipn/
export const REGISTER_URL='https://api-payments.dpay.pl/api/v1_0/payments/register';
export const DETAILS_URL='https://panel.dpay.pl/api/v1/pbl/details';
const sha256=s=>createHash('sha256').update(s,'utf8').digest('hex');
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function credentials(service,hash){
 if(typeof service!=='string'||service.length<1||service.length>100||service.includes('|')||typeof hash!=='string'||!hash.trim()||hash.includes('|'))throw new Error('DPay credentials not configured');
}
export function formatMinor(minor){
 if(!Number.isSafeInteger(minor)||minor<1||minor>99999999)throw new Error('Invalid amount');
 return Math.floor(minor/100)+'.'+String(minor%100).padStart(2,'0');
}
function callback(value){const u=new URL(value);if(u.origin!=='https://konradszewcctvg.org'||u.username||u.password||u.hash)throw new Error('Invalid callback');return u.href}
export function registrationPayload({service,hash,orderId,amountMinor,success,fail,ipn}){
 credentials(service,hash);if(!uuid.test(orderId))throw new Error('Invalid order ID');
 const value=formatMinor(amountMinor),url_success=callback(success),url_fail=callback(fail),url_ipn=callback(ipn);
 return {service,transactionType:'transfers',value,url_success,url_fail,url_ipn,custom:orderId,description:'CCTVG '+orderId,checksum:sha256([service,hash,value,url_success,url_fail,url_ipn].join('|'))};
}
export function detailsPayload({service,hash,transactionId}){
 credentials(service,hash);if(!uuid.test(transactionId))throw new Error('Invalid transaction ID');
 return {service,transaction_id:transactionId,checksum:sha256([service,transactionId,hash].join('|'))};
}
export function verifyIpn(data,hash){
 if(!data||typeof data!=='object'||typeof hash!=='string'||!hash.trim()||typeof data.signature!=='string'||!/^[a-f0-9]{64}$/i.test(data.signature))return false;
 const fields=['id','amount','email','type','attempt','version','custom'];
 if(fields.some(k=>!Object.hasOwn(data,k)||!['string','number'].includes(typeof data[k])))return false;
 const expected=sha256([data.id,hash,data.amount,data.email,data.type,data.attempt,data.version,data.custom].join(''));
 return timingSafeEqual(Buffer.from(expected,'hex'),Buffer.from(data.signature,'hex'));
}
export function matchesPaidDetails(body,order){
 if(!body||body.status!=='success'||!order||!uuid.test(order.provider_transaction_id??''))return false;
 const t=body.transaction;
 return !!t&&t.id===order.provider_transaction_id&&t.status==='paid'&&t.refunded===false&&t.fully_refunded===false&&Number(t.refunded_amount)===0&&typeof t.value==='string'&&t.value===formatMinor(order.amount_minor)&&order.currency==='PLN';
}
export function gatewayUrl(body){
 if(!body||body.error!==false||body.status!==true||!uuid.test(body.transactionId??'')||typeof body.msg!=='string')throw new Error('Invalid DPay response');
 const url=new URL(body.msg);
 if(url.origin!=='https://secure.dpay.pl'||url.username||url.password)throw new Error('Unexpected DPay gateway');
 return {transactionId:body.transactionId,url:url.href};
}
